class Physics {
    constructor() {
        this.gravity = new THREE.Vector3(0, -9.81, 0);
        this.airDensity = 1.225; // kg/m³ at sea level
        this.snowDensity = 400; // kg/m³ for packed snow
        
        // Collision detection parameters
        this.collisionRadius = 0.5;
        this.bounceRestitution = 0.3;
        this.slidingFriction = 0.1;
    }

    // Calculate aerodynamic drag force
    calculateDrag(velocity, dragCoefficient, frontalArea) {
        const speed = velocity.length();
        if (speed === 0) return new THREE.Vector3(0, 0, 0);
        
        const dragMagnitude = 0.5 * this.airDensity * speed * speed * dragCoefficient * frontalArea;
        const dragDirection = velocity.clone().normalize().multiplyScalar(-1);
        
        return dragDirection.multiplyScalar(dragMagnitude);
    }

    // Calculate snow friction force
    calculateSnowFriction(velocity, normal, frictionCoefficient, weight) {
        if (velocity.length() === 0) return new THREE.Vector3(0, 0, 0);
        
        const normalForce = weight * normal.y;
        const frictionMagnitude = frictionCoefficient * normalForce;
        const frictionDirection = velocity.clone().normalize().multiplyScalar(-1);
        
        return frictionDirection.multiplyScalar(frictionMagnitude);
    }

    // Calculate forces for carving turns
    calculateCarvingForce(velocity, edgeAngle, normal, speed) {
        if (Math.abs(edgeAngle) < 0.1 || speed < 5) {
            return new THREE.Vector3(0, 0, 0);
        }
        
        // Centripetal force for carving
        const turnRadius = this.calculateTurnRadius(speed, edgeAngle);
        const centripetal = (speed * speed) / turnRadius;
        
        // Direction perpendicular to velocity
        const perpendicular = new THREE.Vector3();
        perpendicular.crossVectors(velocity.clone().normalize(), normal);
        
        // Apply edge angle influence
        const edgeDirection = Math.sign(edgeAngle);
        perpendicular.multiplyScalar(centripetal * edgeDirection);
        
        return perpendicular;
    }

    calculateTurnRadius(speed, edgeAngle) {
        // Empirical formula for ski turn radius
        const minRadius = 5; // Minimum turn radius in meters
        const maxRadius = 100; // Maximum turn radius in meters
        
        const normalizedEdge = Math.abs(edgeAngle);
        const speedFactor = Math.min(speed / 50, 2); // Speed influence
        
        const radius = minRadius + (maxRadius - minRadius) * (1 - normalizedEdge) / speedFactor;
        return Math.max(minRadius, radius);
    }

    // Check collision between skier and gate
    checkGateCollision(skierPosition, gatePosition, gateWidth) {
        const distance = skierPosition.distanceTo(gatePosition);
        const collisionDistance = gateWidth / 2 + this.collisionRadius;
        
        if (distance < collisionDistance) {
            // Check if skier passed through the gate correctly
            const gateDirection = new THREE.Vector3(1, 0, 0); // Gates are perpendicular to course
            const skierToGate = gatePosition.clone().sub(skierPosition);
            
            // Project skier position onto gate line
            const projection = skierToGate.dot(gateDirection);
            
            return {
                collision: true,
                distance: distance,
                gatePass: Math.abs(projection) < gateWidth / 2,
                missDirection: Math.sign(projection)
            };
        }
        
        return { collision: false };
    }

    // Calculate penalty time for gate infractions
    calculateGatePenalty(missType, discipline) {
        const penalties = {
            slalom: {
                miss: 50, // 50 second penalty for missing gate
                hit: 0    // No penalty for hitting gate in slalom
            },
            giantSlalom: {
                miss: 50,
                hit: 0
            },
            superG: {
                miss: 50,
                hit: 0
            },
            downhill: {
                miss: 50,
                hit: 0
            }
        };
        
        return penalties[discipline][missType] || 0;
    }

    // Simulate ski-snow interaction
    calculateSkiForces(velocity, normal, edgeAngle, skiLength, skiWidth) {
        const forces = {
            friction: new THREE.Vector3(0, 0, 0),
            lift: new THREE.Vector3(0, 0, 0),
            edge: new THREE.Vector3(0, 0, 0)
        };
        
        const speed = velocity.length();
        if (speed === 0) return forces;
        
        // Base friction coefficient depends on snow conditions
        let frictionCoeff = 0.03; // Good waxed skis on groomed snow
        
        // Edge angle affects friction
        frictionCoeff += Math.abs(edgeAngle) * 0.02;
        
        // Calculate friction force
        forces.friction = this.calculateSnowFriction(
            velocity, 
            normal, 
            frictionCoeff, 
            80 * 9.81 // 80kg skier weight
        );
        
        // Calculate edge grip force for carving
        if (Math.abs(edgeAngle) > 0.1) {
            forces.edge = this.calculateCarvingForce(velocity, edgeAngle, normal, speed);
        }
        
        // Small lift force from ski planing effect at high speeds
        if (speed > 20) {
            const liftMagnitude = 0.1 * speed * Math.abs(edgeAngle);
            forces.lift = normal.clone().multiplyScalar(liftMagnitude);
        }
        
        return forces;
    }

    // Calculate air time and trajectory for jumps
    calculateJumpTrajectory(initialVelocity, initialPosition, timeStep, maxTime) {
        const trajectory = [];
        let position = initialPosition.clone();
        let velocity = initialVelocity.clone();
        let time = 0;
        
        while (time < maxTime && position.y >= 0) {
            // Add gravity
            velocity.add(this.gravity.clone().multiplyScalar(timeStep));
            
            // Add air resistance
            const drag = this.calculateDrag(velocity, 0.6, 0.5); // Skier drag coefficient and area
            velocity.add(drag.multiplyScalar(timeStep / 80)); // Divide by mass
            
            // Update position
            position.add(velocity.clone().multiplyScalar(timeStep));
            
            trajectory.push({
                time: time,
                position: position.clone(),
                velocity: velocity.clone()
            });
            
            time += timeStep;
        }
        
        return trajectory;
    }

    // Check if skier is within course boundaries
    checkCourseBounds(position, courseWidth) {
        return Math.abs(position.x) <= courseWidth;
    }

    // Calculate speed loss from various factors
    calculateSpeedLoss(currentSpeed, factors) {
        let speedLoss = 0;
        
        // Air resistance (increases with speed squared)
        speedLoss += factors.airResistance * currentSpeed * currentSpeed * 0.001;
        
        // Snow friction
        speedLoss += factors.snowFriction * 2;
        
        // Turning scrub (speed loss in turns)
        speedLoss += factors.turnScrub * Math.abs(factors.edgeAngle) * currentSpeed * 0.1;
        
        // Braking
        if (factors.braking) {
            speedLoss += 5; // Significant speed loss when braking
        }
        
        return speedLoss;
    }

    // Simulate realistic ski binding release
    checkBindingRelease(forces, speed) {
        const maxForce = 1000; // Newtons - typical binding release force
        const totalForce = forces.friction.length() + forces.edge.length();
        
        // Higher speed increases chance of release
        const speedFactor = Math.min(speed / 100, 2);
        const releaseThreshold = maxForce / speedFactor;
        
        return totalForce > releaseThreshold;
    }

    // Calculate optimal racing line through gates
    calculateRacingLine(gates, startPosition, discipline) {
        const line = [];
        let currentPos = startPosition.clone();
        
        for (let i = 0; i < gates.length; i++) {
            const gate = gates[i];
            const nextGate = gates[i + 1];
            
            // Calculate optimal approach angle
            let approachPoint;
            
            if (discipline === 'slalom') {
                // Tight, direct line for slalom
                approachPoint = gate.position.clone();
            } else if (discipline === 'giantSlalom') {
                // Smooth arc for GS
                if (nextGate) {
                    const midPoint = gate.position.clone().add(nextGate.position).multiplyScalar(0.5);
                    approachPoint = midPoint;
                } else {
                    approachPoint = gate.position.clone();
                }
            } else {
                // Straighter line for speed events
                approachPoint = gate.position.clone();
                if (nextGate) {
                    const direction = nextGate.position.clone().sub(gate.position).normalize();
                    approachPoint.add(direction.multiplyScalar(10));
                }
            }
            
            line.push(approachPoint);
            currentPos = approachPoint;
        }
        
        return line;
    }
}
