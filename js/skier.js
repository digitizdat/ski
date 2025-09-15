class Skier {
    constructor(scene, terrain, camera, discipline = 'downhill') {
        this.scene = scene;
        this.terrain = terrain;
        this.camera = camera;
        this.discipline = discipline;
        
        // Initialize FIS equipment and drag model
        this.fisEquipment = new FISEquipment();
        this.dragModel = new ElfmarkBardalDragModel();
        
        // Get FIS-compliant equipment configuration
        this.equipmentConfig = this.fisEquipment.generateEquipmentConfig(discipline, 1.75, 'expert');
        
        // Skier physics properties
        this.position = new THREE.Vector3(0, 0, -1900); // Start near the top
        this.velocity = new THREE.Vector3(0, 0, 0);
        this.acceleration = new THREE.Vector3(0, 0, 0);
        this.rotation = new THREE.Euler(0, 0, 0);
        this.angularVelocity = new THREE.Vector3(0, 0, 0);
        
        // Skiing parameters - now based on FIS specifications
        this.mass = 80; // kg
        this.gravity = 9.81;
        this.baseAirDrag = 0.3;
        this.snowFriction = 0.03;
        this.edgeGrip = 0.8;
        this.maxSpeed = this.getMaxSpeedForDiscipline(discipline);
        this.maxTurnRate = this.getTurnRateForDiscipline(discipline);
        
        // Body position for aerodynamic calculations
        this.bodyPosition = {
            knee: 150,
            hip: 160,
            arm: 90,
            elbow: 180,
            tuck: false,
            turning: false
        };
        
        // Control state
        this.controls = {
            forward: false,
            backward: false,
            left: false,
            right: false,
            jump: false,
            crouch: false
        };
        
        // Skiing state
        this.isAirborne = false;
        this.groundContact = true;
        this.speed = 0; // km/h
        this.edgeAngle = 0;
        this.carving = false;
        
        // Camera setup for first-person view
        this.setupFirstPersonCamera();
        this.setupControls();
        
        // Visual representation (skis)
        this.createSkis();
    }

    setupFirstPersonCamera() {
        this.camera.position.copy(this.position);
        this.camera.position.y += 1.7; // Eye level
        this.camera.rotation.order = 'YXZ';
        
        // Camera bob parameters for skiing motion
        this.cameraBob = {
            time: 0,
            intensity: 0.02,
            frequency: 0.01
        };
    }

    setupControls() {
        // Keyboard controls
        document.addEventListener('keydown', (event) => {
            switch(event.code) {
                case 'KeyW':
                    this.controls.forward = true;
                    break;
                case 'KeyS':
                    this.controls.backward = true;
                    break;
                case 'KeyA':
                    this.controls.left = true;
                    break;
                case 'KeyD':
                    this.controls.right = true;
                    break;
                case 'Space':
                    this.controls.jump = true;
                    event.preventDefault();
                    break;
                case 'ShiftLeft':
                    this.controls.crouch = true;
                    break;
            }
        });

        document.addEventListener('keyup', (event) => {
            switch(event.code) {
                case 'KeyW':
                    this.controls.forward = false;
                    break;
                case 'KeyS':
                    this.controls.backward = false;
                    break;
                case 'KeyA':
                    this.controls.left = false;
                    break;
                case 'KeyD':
                    this.controls.right = false;
                    break;
                case 'Space':
                    this.controls.jump = false;
                    break;
                case 'ShiftLeft':
                    this.controls.crouch = false;
                    break;
            }
        });

        // Mouse controls for looking around
        this.mouseX = 0;
        this.mouseY = 0;
        // Mouse movement for camera control
        document.addEventListener('mousemove', (event) => {
            if (document.pointerLockElement) {
                this.mouseX += event.movementX * this.mouseSensitivity;
                this.mouseY += event.movementY * this.mouseSensitivity;
                
                // Limit vertical look
                this.mouseY = Math.max(-Math.PI/3, Math.min(Math.PI/3, this.mouseY));
            }
        });

        // Add pointer lock event listeners for debugging
        document.addEventListener('pointerlockchange', () => {
            if (document.pointerLockElement) {
                console.log('Pointer lock activated');
            } else {
                console.log('Pointer lock deactivated');
            }
        });

        document.addEventListener('pointerlockerror', (event) => {
            console.error('Pointer lock error:', event);
        });

        // Request pointer lock when clicking on canvas
        const canvas = document.getElementById('canvas');
        canvas.addEventListener('click', (event) => {
            const hasPointerLock = !!document.pointerLockElement;
            
            if (!hasPointerLock) {
                document.body.requestPointerLock();
            }
        });
    }

    createSkis() {
        // Create realistic downhill skis with proper dimensions and shape
        this.createRealisticSkis();
        this.createRealisticPoles();
    }
    
    createRealisticSkis() {
        // Use FIS-compliant ski dimensions based on discipline
        const skiSpecs = this.equipmentConfig.skis;
        const skiLength = skiSpecs.length;
        const skiWidth = skiSpecs.waistWidth;
        const skiThickness = skiSpecs.thickness;
        
        // Create ski shape with proper camber and sidecut
        const skiShape = new THREE.Shape();
        
        // Define ski outline with FIS-compliant hourglass sidecut
        const tipWidth = skiSpecs.tipWidth;
        const waistWidth = skiSpecs.waistWidth;
        const tailWidth = skiSpecs.tailWidth;
        
        // Create ski profile points
        const points = [];
        for (let i = 0; i <= 50; i++) {
            const t = i / 50;
            const z = (t - 0.5) * skiLength;
            
            let width;
            if (t < 0.3) {
                // Tip section - wider
                width = tipWidth - (tipWidth - waistWidth) * (t / 0.3);
            } else if (t > 0.7) {
                // Tail section
                width = waistWidth + (tailWidth - waistWidth) * ((t - 0.7) / 0.3);
            } else {
                // Waist section
                width = waistWidth;
            }
            
            points.push(new THREE.Vector2(width / 2, z));
        }
        
        // Mirror for other side
        for (let i = 49; i >= 0; i--) {
            const point = points[i];
            points.push(new THREE.Vector2(-point.x, point.y));
        }
        
        skiShape.setFromPoints(points);
        
        // Extrude ski with camber
        const extrudeSettings = {
            depth: skiThickness,
            bevelEnabled: true,
            bevelThickness: 0.002,
            bevelSize: 0.002,
            bevelSegments: 3
        };
        
        const skiGeometry = new THREE.ExtrudeGeometry(skiShape, extrudeSettings);
        
        // Create ski materials
        const skiTopMaterial = new THREE.MeshPhongMaterial({ 
            color: 0x1a1a1a, // Black racing ski top
            shininess: 100
        });
        
        const skiBottomMaterial = new THREE.MeshPhongMaterial({ 
            color: 0xffff00, // Yellow racing base
            shininess: 200
        });
        
        // Create ski meshes
        this.leftSki = new THREE.Mesh(skiGeometry, skiTopMaterial);
        this.rightSki = new THREE.Mesh(skiGeometry, skiTopMaterial);
        
        // Add ski tips (rounded and bent up)
        this.addSkiTips();
        
        this.scene.add(this.leftSki);
        this.scene.add(this.rightSki);
    }
    
    addSkiTips() {
        // Create rounded, upturned ski tips
        const tipGeometry = new THREE.SphereGeometry(0.03, 8, 8);
        const tipMaterial = new THREE.MeshLambertMaterial({ color: 0x333333 });
        
        // Left ski tip
        const leftTip = new THREE.Mesh(tipGeometry, tipMaterial);
        leftTip.position.set(0, 0.02, 1.075); // At front of ski, slightly raised
        this.leftSki.add(leftTip);
        
        // Right ski tip
        const rightTip = new THREE.Mesh(tipGeometry, tipMaterial);
        rightTip.position.set(0, 0.02, 1.075);
        this.rightSki.add(rightTip);
    }
    
    createRealisticPoles() {
        // Create FIS-compliant racing poles based on discipline
        const poleSpecs = this.equipmentConfig.poles;
        const poleGroup = new THREE.Group();
        
        // Main pole shaft (bent according to discipline requirements)
        const bendFactor = poleSpecs.bendAngle;
        const poleLength = poleSpecs.length;
        
        const shaftCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(0.1 * bendFactor, -0.3 * poleLength, 0),
            new THREE.Vector3(0.2 * bendFactor, -0.6 * poleLength, 0),
            new THREE.Vector3(0.15 * bendFactor, -poleLength, 0)
        ]);
        
        const shaftGeometry = new THREE.TubeGeometry(shaftCurve, 20, 0.008, 8, false);
        const shaftMaterial = new THREE.MeshPhongMaterial({ 
            color: 0x2c5aa0, // Blue racing pole
            shininess: 100
        });
        
        // Pole grips
        const gripGeometry = new THREE.CylinderGeometry(0.015, 0.015, 0.15);
        const gripMaterial = new THREE.MeshLambertMaterial({ color: 0x000000 });
        
        // Pole baskets - size based on discipline
        const basketSize = poleSpecs.basketSize;
        const basketGeometry = new THREE.CylinderGeometry(basketSize, basketSize, 0.005);
        const basketMaterial = new THREE.MeshLambertMaterial({ color: 0xff6600 });
        
        // Create left pole
        this.leftPole = new THREE.Group();
        const leftShaft = new THREE.Mesh(shaftGeometry, shaftMaterial);
        const leftGrip = new THREE.Mesh(gripGeometry, gripMaterial);
        const leftBasket = new THREE.Mesh(basketGeometry, basketMaterial);
        
        leftGrip.position.set(0, 0.075, 0);
        leftBasket.position.set(0.15 * bendFactor, -poleLength, 0);
        
        this.leftPole.add(leftShaft);
        this.leftPole.add(leftGrip);
        this.leftPole.add(leftBasket);
        
        // Create right pole (mirrored)
        this.rightPole = new THREE.Group();
        const rightShaft = new THREE.Mesh(shaftGeometry, shaftMaterial);
        const rightGrip = new THREE.Mesh(gripGeometry, gripMaterial);
        const rightBasket = new THREE.Mesh(basketGeometry, basketMaterial);
        
        rightGrip.position.set(0, 0.075, 0);
        rightBasket.position.set(-0.15 * bendFactor, -poleLength, 0); // Mirrored
        
        this.rightPole.add(rightShaft);
        this.rightPole.add(rightGrip);
        this.rightPole.add(rightBasket);
        
        // Mirror right pole
        this.rightPole.scale.x = -1;
        
        this.scene.add(this.leftPole);
        this.scene.add(this.rightPole);
    }

    update(deltaTime) {
        // Get terrain height and normal at current position
        const terrainHeight = this.terrain.getHeightAt(this.position.x, this.position.z);
        const terrainNormal = this.terrain.getNormalAt(this.position.x, this.position.z);
        
        // Check if skier is on ground
        this.groundContact = this.position.y <= terrainHeight + 0.1;
        this.isAirborne = !this.groundContact;
        
        // Apply physics
        this.applyGravity(deltaTime, terrainNormal);
        this.applySkiingForces(deltaTime, terrainNormal);
        this.handleControls(deltaTime);
        this.updatePosition(deltaTime);
        this.updateCamera(deltaTime);
        this.updateSkiVisuals();
        
        // Calculate speed in km/h
        this.speed = this.velocity.length() * 3.6;
        
        // Limit maximum speed based on discipline
        if (this.speed > this.maxSpeed) {
            this.velocity.multiplyScalar(this.maxSpeed / this.speed);
            this.speed = this.maxSpeed;
        }
    }

    applyGravity(deltaTime, terrainNormal) {
        if (this.isAirborne) {
            // Free fall
            this.acceleration.y -= this.gravity;
        } else {
            // Gravity component along slope - this provides the main forward force
            const slopeGravity = new THREE.Vector3(0, -this.gravity, 0);
            const slopeComponent = slopeGravity.clone().projectOnPlane(terrainNormal);
            this.acceleration.add(slopeComponent.multiplyScalar(deltaTime * 10)); // Increased multiplier for movement
            
            // Add initial downhill push if velocity is very low
            if (this.velocity.length() < 1) {
                const downhillDirection = new THREE.Vector3(0, 0, 1); // Forward direction
                this.acceleration.add(downhillDirection.multiplyScalar(this.gravity * deltaTime));
            }
        }
    }

    applySkiingForces(deltaTime, terrainNormal) {
        if (!this.groundContact) return;
        
        // Snow friction - varies by discipline and ski specs
        const frictionCoeff = this.calculateFrictionCoefficient();
        const frictionForce = this.velocity.clone().normalize().multiplyScalar(-frictionCoeff * this.gravity);
        this.acceleration.add(frictionForce.multiplyScalar(deltaTime));
        
        // Advanced aerodynamic drag using Elfmark & Bardal model
        const currentSpeed = this.velocity.length();
        if (currentSpeed > 0) {
            const dragForce = this.calculateAerodynamicDrag(currentSpeed);
            const dragVector = this.velocity.clone().normalize().multiplyScalar(-dragForce / this.mass);
            this.acceleration.add(dragVector.multiplyScalar(deltaTime));
        }
        
        // Edge grip for carving turns
        if (this.carving && Math.abs(this.edgeAngle) > 0.1) {
            const edgeForce = new THREE.Vector3();
            edgeForce.crossVectors(this.velocity, terrainNormal);
            edgeForce.normalize().multiplyScalar(this.edgeGrip * Math.abs(this.edgeAngle));
            this.acceleration.add(edgeForce.multiplyScalar(deltaTime));
        }
    }

    handleControls(deltaTime) {
        if (!this.groundContact) return;
        
        const turnForce = 0.5;
        const speedFactor = Math.min(this.speed / 50, 1); // More responsive at higher speeds
        
        // Steering
        if (this.controls.left) {
            this.angularVelocity.y += this.maxTurnRate * deltaTime * speedFactor;
            this.edgeAngle = Math.min(this.edgeAngle + deltaTime * 2, 1);
            this.carving = true;
        } else if (this.controls.right) {
            this.angularVelocity.y -= this.maxTurnRate * deltaTime * speedFactor;
            this.edgeAngle = Math.max(this.edgeAngle - deltaTime * 2, -1);
            this.carving = true;
        } else {
            // Return to neutral
            this.edgeAngle *= 0.95;
            this.carving = Math.abs(this.edgeAngle) > 0.1;
        }
        
        // Speed control and body position
        if (this.controls.forward) {
            // Tuck position - update body angles for aerodynamics
            this.bodyPosition.tuck = true;
            this.bodyPosition.knee = Math.max(90, this.bodyPosition.knee - deltaTime * 100);
            this.bodyPosition.hip = Math.max(70, this.bodyPosition.hip - deltaTime * 80);
            this.bodyPosition.arm = Math.max(0, this.bodyPosition.arm - deltaTime * 150);
            this.bodyPosition.elbow = Math.min(120, this.bodyPosition.elbow - deltaTime * 100);
        } else {
            // Return to normal position
            this.bodyPosition.tuck = false;
            this.bodyPosition.knee = Math.min(150, this.bodyPosition.knee + deltaTime * 50);
            this.bodyPosition.hip = Math.min(160, this.bodyPosition.hip + deltaTime * 40);
            this.bodyPosition.arm = Math.min(90, this.bodyPosition.arm + deltaTime * 75);
            this.bodyPosition.elbow = Math.max(180, this.bodyPosition.elbow + deltaTime * 50);
        }
        
        if (this.controls.backward) {
            // Snow plow - increase friction
            const brakeForce = this.velocity.clone().normalize().multiplyScalar(-2);
            this.acceleration.add(brakeForce.multiplyScalar(deltaTime));
        }
        
        // Jumping
        if (this.controls.jump && this.groundContact) {
            this.velocity.y += 8; // Jump velocity
            this.isAirborne = true;
            this.groundContact = false;
        }
        
        // Apply angular velocity damping
        this.angularVelocity.multiplyScalar(0.9);
        
        // Update body position based on turning
        this.bodyPosition.turning = Math.abs(this.edgeAngle) > 0.1;
    }

    /**
     * Get maximum speed for discipline
     */
    getMaxSpeedForDiscipline(discipline) {
        const speedLimits = {
            downhill: 140,     // km/h
            superG: 120,
            giantSlalom: 80,
            slalom: 60
        };
        return speedLimits[discipline] || 100;
    }

    /**
     * Get turn rate for discipline
     */
    getTurnRateForDiscipline(discipline) {
        const turnRates = {
            downhill: 1.0,     // Slower turns for stability
            superG: 1.5,
            giantSlalom: 2.0,
            slalom: 3.0        // Quick turns required
        };
        return turnRates[discipline] || 2.0;
    }

    /**
     * Calculate friction coefficient based on ski specs and conditions
     */
    calculateFrictionCoefficient() {
        const baseCoeff = this.snowFriction;
        const skiSpecs = this.equipmentConfig.skis;
        
        // Longer skis have slightly less friction due to better glide
        const lengthFactor = 1 - (skiSpecs.length - 1.5) * 0.01;
        
        // Wider skis have slightly more friction
        const widthFactor = 1 + (skiSpecs.waistWidth - 0.060) * 2;
        
        return baseCoeff * lengthFactor * widthFactor;
    }

    /**
     * Calculate aerodynamic drag force using Elfmark & Bardal model
     */
    calculateAerodynamicDrag(velocity) {
        // Convert velocity from m/s to the model's expected units
        const velocityMs = velocity;
        
        // Update body position based on current skiing state
        const skiingState = {
            speed: this.speed,
            tuck: this.bodyPosition.tuck,
            turning: this.bodyPosition.turning,
            edgeAngle: this.edgeAngle
        };
        
        // Calculate current body position
        const currentPosition = this.dragModel.calculatePositionFromState(skiingState);
        
        // Update our body position with calculated values
        Object.assign(this.bodyPosition, currentPosition);
        
        // Calculate drag force using the model
        const dragForce = this.dragModel.calculateDragForce(velocityMs, this.bodyPosition);
        
        return dragForce;
    }

    updatePosition(deltaTime) {
        // Update velocity with acceleration
        this.velocity.add(this.acceleration.clone().multiplyScalar(deltaTime));
        
        // Apply rotation from angular velocity
        this.rotation.y += this.angularVelocity.y * deltaTime;
        
        // Rotate velocity vector based on skier orientation
        const rotationMatrix = new THREE.Matrix4().makeRotationY(this.rotation.y);
        const forwardDirection = new THREE.Vector3(0, 0, 1).applyMatrix4(rotationMatrix);
        
        // Project velocity onto forward direction for realistic skiing
        const forwardSpeed = this.velocity.dot(forwardDirection);
        const sidewaysSpeed = this.velocity.clone().sub(forwardDirection.multiplyScalar(forwardSpeed));
        
        // Reduce sideways sliding based on edge grip
        sidewaysSpeed.multiplyScalar(1 - this.edgeGrip * Math.abs(this.edgeAngle));
        
        this.velocity = forwardDirection.multiplyScalar(forwardSpeed).add(sidewaysSpeed);
        
        // Update position
        this.position.add(this.velocity.clone().multiplyScalar(deltaTime));
        
        // Ground collision
        const terrainHeight = this.terrain.getHeightAt(this.position.x, this.position.z);
        if (this.position.y < terrainHeight) {
            this.position.y = terrainHeight;
            this.velocity.y = Math.max(0, this.velocity.y); // Stop downward velocity
            this.groundContact = true;
            this.isAirborne = false;
        }
        
        // Reset acceleration
        this.acceleration.set(0, 0, 0);
    }

    updateCamera(deltaTime) {
        // Camera follows skier with smooth interpolation
        const targetPosition = this.position.clone();
        targetPosition.y += 1.7; // Eye level
        
        this.camera.position.lerp(targetPosition, 0.1);
        
        // Apply camera rotation from mouse
        this.camera.rotation.y = this.rotation.y + this.mouseX;
        this.camera.rotation.x = this.mouseY;
        
        // Camera bob effect based on speed
        this.cameraBob.time += deltaTime * this.speed * this.cameraBob.frequency;
        const bobOffset = Math.sin(this.cameraBob.time) * this.cameraBob.intensity * (this.speed / 50);
        this.camera.position.y += bobOffset;
        
        // Banking effect in turns
        const bankAngle = this.edgeAngle * 0.2;
        this.camera.rotation.z = bankAngle;
    }

    updateSkiVisuals() {
        // Update ski positions with proper spacing for downhill skis
        const skiOffset = 0.25; // Narrower stance for racing
        const skiHeight = this.terrain.getHeightAt(this.position.x, this.position.z) + 0.008;
        
        // Left ski - positioned with proper racing stance
        this.leftSki.position.set(
            this.position.x - Math.cos(this.rotation.y + Math.PI/2) * skiOffset,
            skiHeight,
            this.position.z - Math.sin(this.rotation.y + Math.PI/2) * skiOffset
        );
        this.leftSki.rotation.y = this.rotation.y;
        this.leftSki.rotation.z = this.edgeAngle * 0.2; // Subtle edge angle
        this.leftSki.rotation.x = -Math.PI / 2; // Lay flat on snow
        
        // Right ski
        this.rightSki.position.set(
            this.position.x + Math.cos(this.rotation.y + Math.PI/2) * skiOffset,
            skiHeight,
            this.position.z + Math.sin(this.rotation.y + Math.PI/2) * skiOffset
        );
        this.rightSki.rotation.y = this.rotation.y;
        this.rightSki.rotation.z = -this.edgeAngle * 0.2;
        this.rightSki.rotation.x = -Math.PI / 2;
        
        // Update realistic ski poles with proper racing position
        const poleHeight = 0.4; // Lower for aerodynamic tuck
        const poleOffset = 0.6;
        
        // Left pole - bent forward for downhill racing
        this.leftPole.position.set(
            this.position.x - Math.cos(this.rotation.y + Math.PI/2) * poleOffset,
            this.position.y + poleHeight,
            this.position.z - Math.sin(this.rotation.y + Math.PI/2) * poleOffset
        );
        this.leftPole.rotation.y = this.rotation.y;
        this.leftPole.rotation.x = Math.PI / 6; // Angled forward for aerodynamics
        
        // Right pole
        this.rightPole.position.set(
            this.position.x + Math.cos(this.rotation.y + Math.PI/2) * poleOffset,
            this.position.y + poleHeight,
            this.position.z + Math.sin(this.rotation.y + Math.PI/2) * poleOffset
        );
        this.rightPole.rotation.y = this.rotation.y;
        this.rightPole.rotation.x = Math.PI / 6;
        
        // Add dynamic pole movement based on speed and turns
        if (this.speed > 30) {
            // Tuck position at high speeds
            this.leftPole.rotation.x = Math.PI / 4;
            this.rightPole.rotation.x = Math.PI / 4;
        }
        
        // Pole sway in turns
        const turnInfluence = this.edgeAngle * 0.3;
        this.leftPole.rotation.z = turnInfluence;
        this.rightPole.rotation.z = -turnInfluence;
    }

    getPosition() {
        return this.position.clone();
    }

    getSpeed() {
        return this.speed;
    }

    reset(startPosition) {
        this.position.copy(startPosition);
        this.velocity.set(0, 0, 0);
        this.acceleration.set(0, 0, 0);
        this.rotation.set(0, 0, 0);
        this.angularVelocity.set(0, 0, 0);
        this.speed = 0;
        this.edgeAngle = 0;
        this.carving = false;
        this.isAirborne = false;
        this.groundContact = true;
        
        // Reset camera
        this.mouseX = 0;
        this.mouseY = 0;
        this.cameraBob.time = 0;
    }
}
