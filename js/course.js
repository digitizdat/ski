class Course {
    constructor(scene, terrain, discipline, venueSpec = null) {
        this.scene = scene;
        this.terrain = terrain;
        this.discipline = discipline;
        this.venueSpec = venueSpec;
        this.gates = [];
        this.startGate = null;
        this.finishGate = null;
        this.courseLength = 0;
        this.verticalDrop = 0;
        
        this.disciplineRules = {
            downhill: {
                minVerticalDrop: 800,
                maxVerticalDrop: 1100,
                minGates: 40,
                maxGates: 60,
                gateWidth: 8,
                minGateDistance: 25,
                maxGateDistance: 80,
                courseWidth: 40
            },
            superG: {
                minVerticalDrop: 400,
                maxVerticalDrop: 650,
                minGates: 35,
                maxGates: 50,
                gateWidth: 6,
                minGateDistance: 25,
                maxGateDistance: 60,
                courseWidth: 35
            },
            giantSlalom: {
                minVerticalDrop: 250,
                maxVerticalDrop: 450,
                minGates: 56,
                maxGates: 70,
                gateWidth: 4,
                minGateDistance: 20,
                maxGateDistance: 27,
                courseWidth: 30
            },
            slalom: {
                minVerticalDrop: 140,
                maxVerticalDrop: 220,
                minGates: 55,
                maxGates: 75,
                gateWidth: 4,
                minGateDistance: 6,
                maxGateDistance: 13,
                courseWidth: 25
            }
        };
        
        this.generateCourse();
    }

    generateCourse() {
        const rules = this.disciplineRules[this.discipline];
        
        // Use venue specifications if available, otherwise use discipline rules
        let courseParams;
        if (this.venueSpec) {
            courseParams = {
                verticalDrop: this.venueSpec.verticalDrop,
                courseLength: this.venueSpec.courseLength,
                numGates: this.venueSpec.gates || Math.floor(rules.minGates + Math.random() * (rules.maxGates - rules.minGates)),
                maxGradient: this.venueSpec.maxGradient,
                characteristics: this.venueSpec.characteristics || []
            };
        } else {
            // Calculate course parameters using discipline rules
            courseParams = {
                verticalDrop: rules.minVerticalDrop + Math.random() * (rules.maxVerticalDrop - rules.minVerticalDrop),
                courseLength: 2000, // Default length
                numGates: Math.floor(rules.minGates + Math.random() * (rules.maxGates - rules.minGates)),
                maxGradient: 30,
                characteristics: []
            };
        }
        
        this.verticalDrop = courseParams.verticalDrop;
        const numGates = courseParams.numGates;
        
        // Generate start position at the top of the slope
        const startZ = -this.terrain.depth / 2 + 100;
        const startHeight = this.terrain.getHeightAt(0, startZ);
        
        // Generate finish position based on venue course length or calculated distance
        let finishZ;
        if (this.venueSpec && this.venueSpec.courseLength) {
            // Use actual venue course length
            finishZ = startZ + courseParams.courseLength;
        } else {
            // Calculate based on vertical drop and terrain
            finishZ = startZ + (this.verticalDrop / Math.sin(Math.atan(this.verticalDrop / 2000))) * 2;
        }
        
        const finishHeight = startHeight - this.verticalDrop;
        this.courseLength = Math.abs(finishZ - startZ);
        
        // Create start and finish gates
        this.createStartFinishGates(startZ, finishZ, startHeight, finishHeight);
        
        // Generate gates based on discipline rules and venue characteristics
        this.generateGates(rules, numGates, startZ, finishZ, startHeight, finishHeight, courseParams);
        
        // Add course markers and safety nets
        this.addCourseMarkers(rules);
        
        // Add venue-specific terrain features
        if (this.venueSpec) {
            this.addVenueFeatures(courseParams.characteristics, startZ, finishZ);
        }
    }

    createStartFinishGates(startZ, finishZ, startHeight, finishHeight) {
        // Start gate
        this.startGate = this.createGate(0, startZ, startHeight, 'start', 0xff0000);
        
        // Finish gate
        this.finishGate = this.createGate(0, finishZ, finishHeight, 'finish', 0x00ff00);
    }

    generateGates(rules, numGates, startZ, finishZ, startHeight, finishHeight, courseParams) {
        const totalDistance = finishZ - startZ;
        let currentZ = startZ + 50; // Start after the start gate
        let currentX = 0;
        let gateNumber = 1;
        let isRedGate = true; // Alternating red/blue gates
        
        while (currentZ < finishZ - 50 && this.gates.length < numGates) {
            // Calculate gate spacing based on discipline
            let gateDistance;
            
            if (this.discipline === 'slalom') {
                // Slalom has tighter, more rhythmic gate spacing
                gateDistance = rules.minGateDistance + 
                    Math.random() * (rules.maxGateDistance - rules.minGateDistance);
                
                // Create slalom rhythm with alternating turns
                const turnDirection = (gateNumber % 2 === 0) ? 1 : -1;
                const turnIntensity = 0.3 + Math.random() * 0.4;
                currentX += turnDirection * turnIntensity * rules.courseWidth;
                
            } else if (this.discipline === 'giantSlalom') {
                // Giant slalom has medium spacing with flowing turns
                gateDistance = rules.minGateDistance + 
                    Math.random() * (rules.maxGateDistance - rules.minGateDistance);
                
                // Create flowing GS turns
                const turnPhase = (gateNumber / numGates) * Math.PI * 4;
                currentX = Math.sin(turnPhase) * rules.courseWidth * 0.6;
                
            } else if (this.discipline === 'superG') {
                // Super G has varied spacing with technical sections
                gateDistance = rules.minGateDistance + 
                    Math.random() * (rules.maxGateDistance - rules.minGateDistance);
                
                // Mix of straight sections and technical turns
                if (Math.random() < 0.3) {
                    // Technical section
                    const turnDirection = (Math.random() < 0.5) ? 1 : -1;
                    currentX += turnDirection * (0.2 + Math.random() * 0.3) * rules.courseWidth;
                } else {
                    // Straighter section
                    currentX += (Math.random() - 0.5) * 0.2 * rules.courseWidth;
                }
                
            } else { // Downhill
                // Downhill has wider spacing with speed sections
                gateDistance = rules.minGateDistance + 
                    Math.random() * (rules.maxGateDistance - rules.minGateDistance);
                
                // Downhill gates follow terrain more naturally
                const terrainVariation = (Math.random() - 0.5) * rules.courseWidth * 0.3;
                currentX += terrainVariation;
            }
            
            // Apply venue-specific gate patterns
            if (courseParams.characteristics) {
                gateDistance = this.applyVenueCharacteristics(gateDistance, currentX, courseParams.characteristics, gateNumber);
            }
            
            currentZ += gateDistance;
            
            // Ensure gates stay within course boundaries
            currentX = Math.max(-rules.courseWidth/2, Math.min(rules.courseWidth/2, currentX));
            
            // Calculate height at gate position
            const gateHeight = this.terrain.getHeightAt(currentX, currentZ);
            
            // Create gate
            const gateColor = isRedGate ? 0xff0000 : 0x0000ff;
            const gate = this.createGate(currentX, currentZ, gateHeight, gateNumber, gateColor);
            this.gates.push(gate);
            
            gateNumber++;
            isRedGate = !isRedGate;
        }
    }

    applyVenueCharacteristics(gateDistance, currentX, characteristics, gateNumber) {
        let modifiedDistance = gateDistance;
        
        characteristics.forEach(char => {
            const lowerChar = char.toLowerCase();
            
            if (lowerChar.includes('steep') || lowerChar.includes('mausefalle')) {
                // Tighter gates on steep sections
                modifiedDistance *= 0.8;
            } else if (lowerChar.includes('fast') || lowerChar.includes('gliding')) {
                // Wider spacing for speed sections
                modifiedDistance *= 1.3;
            } else if (lowerChar.includes('technical') || lowerChar.includes('rhythm')) {
                // More consistent spacing for technical sections
                modifiedDistance = gateDistance * (0.9 + Math.random() * 0.2);
            } else if (lowerChar.includes('compression') || lowerChar.includes('jump')) {
                // Adjust spacing around terrain features
                if (gateNumber % 8 === 0) { // Every 8th gate near terrain feature
                    modifiedDistance *= 0.7;
                }
            }
        });
        
        return modifiedDistance;
    }

    createGate(x, z, height, number, color) {
        const gate = {
            position: new THREE.Vector3(x, height, z),
            number: number,
            passed: false,
            poles: []
        };
        
        const rules = this.disciplineRules[this.discipline];
        const poleHeight = 1.8; // Standard gate pole height
        const poleRadius = 0.05;
        
        // Create gate poles
        const poleGeometry = new THREE.CylinderGeometry(poleRadius, poleRadius, poleHeight);
        const poleMaterial = new THREE.MeshLambertMaterial({ color: color });
        
        // Left pole
        const leftPole = new THREE.Mesh(poleGeometry, poleMaterial);
        leftPole.position.set(x - rules.gateWidth / 2, height + poleHeight / 2, z);
        leftPole.castShadow = true;
        this.scene.add(leftPole);
        gate.poles.push(leftPole);
        
        // Right pole
        const rightPole = new THREE.Mesh(poleGeometry, poleMaterial);
        rightPole.position.set(x + rules.gateWidth / 2, height + poleHeight / 2, z);
        rightPole.castShadow = true;
        this.scene.add(rightPole);
        gate.poles.push(rightPole);
        
        // Add gate flags for slalom and giant slalom
        if (this.discipline === 'slalom' || this.discipline === 'giantSlalom') {
            this.addGateFlag(leftPole, color);
            this.addGateFlag(rightPole, color);
        }
        
        // Add gate number
        if (typeof number === 'number') {
            this.addGateNumber(x, height + poleHeight + 0.5, z, number);
        }
        
        return gate;
    }

    addGateFlag(pole, color) {
        const flagGeometry = new THREE.PlaneGeometry(0.8, 0.6);
        const flagMaterial = new THREE.MeshLambertMaterial({ 
            color: color,
            transparent: true,
            opacity: 0.8,
            side: THREE.DoubleSide
        });
        
        const flag = new THREE.Mesh(flagGeometry, flagMaterial);
        flag.position.copy(pole.position);
        flag.position.y += 0.8;
        flag.position.x += (pole.position.x > 0) ? 0.5 : -0.5;
        
        this.scene.add(flag);
    }

    addGateNumber(x, y, z, number) {
        // Create text sprite for gate number
        const canvas = document.createElement('canvas');
        canvas.width = 128;
        canvas.height = 128;
        const ctx = canvas.getContext('2d');
        
        ctx.fillStyle = 'white';
        ctx.fillRect(0, 0, 128, 128);
        ctx.fillStyle = 'black';
        ctx.font = 'bold 48px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(number.toString(), 64, 80);
        
        const texture = new THREE.CanvasTexture(canvas);
        const spriteMaterial = new THREE.SpriteMaterial({ map: texture });
        const sprite = new THREE.Sprite(spriteMaterial);
        
        sprite.position.set(x, y, z);
        sprite.scale.set(2, 2, 1);
        
        this.scene.add(sprite);
    }

    addCourseMarkers(rules) {
        // Add course boundary markers
        const markerGeometry = new THREE.CylinderGeometry(0.1, 0.1, 2);
        const markerMaterial = new THREE.MeshLambertMaterial({ color: 0xffff00 });
        
        const courseStart = -this.terrain.depth / 2 + 100;
        const courseEnd = courseStart + this.courseLength;
        
        // Place markers along course boundaries
        for (let z = courseStart; z < courseEnd; z += 50) {
            const height = this.terrain.getHeightAt(0, z);
            
            // Left boundary
            const leftMarker = new THREE.Mesh(markerGeometry, markerMaterial);
            leftMarker.position.set(-rules.courseWidth - 10, height + 1, z);
            this.scene.add(leftMarker);
            
            // Right boundary
            const rightMarker = new THREE.Mesh(markerGeometry, markerMaterial);
            rightMarker.position.set(rules.courseWidth + 10, height + 1, z);
            this.scene.add(rightMarker);
        }
        
        // Add safety nets for technical disciplines
        if (this.discipline === 'slalom' || this.discipline === 'giantSlalom') {
            this.addSafetyNets(rules);
        }
    }

    addSafetyNets(rules) {
        const netGeometry = new THREE.PlaneGeometry(100, 3);
        const netMaterial = new THREE.MeshLambertMaterial({ 
            color: 0x0066cc,
            transparent: true,
            opacity: 0.3,
            side: THREE.DoubleSide
        });
        
        const courseStart = -this.terrain.depth / 2 + 100;
        const courseEnd = courseStart + this.courseLength;
        
        for (let z = courseStart; z < courseEnd; z += 100) {
            const height = this.terrain.getHeightAt(0, z);
            
            // Left net
            const leftNet = new THREE.Mesh(netGeometry, netMaterial);
            leftNet.position.set(-rules.courseWidth - 15, height + 1.5, z);
            leftNet.rotation.y = Math.PI / 2;
            this.scene.add(leftNet);
            
            // Right net
            const rightNet = new THREE.Mesh(netGeometry, netMaterial);
            rightNet.position.set(rules.courseWidth + 15, height + 1.5, z);
            rightNet.rotation.y = Math.PI / 2;
            this.scene.add(rightNet);
        }
    }

    checkGateCollision(skierPosition, skierRadius = 1) {
        for (let i = 0; i < this.gates.length; i++) {
            const gate = this.gates[i];
            
            if (!gate.passed) {
                const distance = skierPosition.distanceTo(gate.position);
                
                if (distance < this.disciplineRules[this.discipline].gateWidth / 2 + skierRadius) {
                    gate.passed = true;
                    return { gate: gate, index: i };
                }
            }
        }
        
        return null;
    }

    getNextGate(currentGateIndex) {
        if (currentGateIndex < this.gates.length - 1) {
            return this.gates[currentGateIndex + 1];
        }
        return this.finishGate;
    }

    getCourseInfo() {
        return {
            discipline: this.discipline,
            totalGates: this.gates.length,
            verticalDrop: Math.round(this.verticalDrop),
            courseLength: Math.round(this.courseLength),
            rules: this.disciplineRules[this.discipline]
        };
    }

    addVenueFeatures(characteristics, startZ, finishZ) {
        if (!characteristics) return;

        // Add venue-specific visual elements based on characteristics
        characteristics.forEach(feature => {
            switch (feature) {
                case 'olympic':
                    this.addOlympicBranding();
                    break;
                case 'glacier':
                    this.addGlacierMarkers();
                    break;
                case 'night':
                    this.addNightLighting();
                    break;
                case 'steep':
                    this.addSteepSectionWarnings(startZ, finishZ);
                    break;
                case 'technical':
                    this.addTechnicalSectionMarkers(startZ, finishZ);
                    break;
                case 'jump':
                    this.addJumpMarkers(startZ, finishZ);
                    break;
            }
        });
    }

    addOlympicBranding() {
        // Add Olympic rings or branding elements
        const ringGeometry = new THREE.TorusGeometry(2, 0.3, 8, 16);
        const ringMaterial = new THREE.MeshLambertMaterial({ color: 0x0066cc });
        
        const olympicRing = new THREE.Mesh(ringGeometry, ringMaterial);
        olympicRing.position.set(-50, 10, -100);
        olympicRing.rotation.x = Math.PI / 2;
        this.scene.add(olympicRing);
    }

    addGlacierMarkers() {
        // Add glacier warning signs and ice formations
        const markerGeometry = new THREE.BoxGeometry(2, 3, 0.2);
        const markerMaterial = new THREE.MeshLambertMaterial({ color: 0x00aaff });
        
        for (let i = 0; i < 3; i++) {
            const marker = new THREE.Mesh(markerGeometry, markerMaterial);
            marker.position.set(
                (Math.random() - 0.5) * 100,
                5,
                -200 - i * 300
            );
            this.scene.add(marker);
        }
    }

    addNightLighting() {
        // Add floodlights for night racing
        const lightGeometry = new THREE.CylinderGeometry(1, 2, 8);
        const lightMaterial = new THREE.MeshLambertMaterial({ color: 0xffffaa });
        
        for (let i = 0; i < 6; i++) {
            const light = new THREE.Mesh(lightGeometry, lightMaterial);
            light.position.set(
                (i % 2 === 0 ? -60 : 60),
                15,
                -100 - i * 200
            );
            this.scene.add(light);
        }
    }

    addSteepSectionWarnings(startZ, finishZ) {
        // Add warning signs for steep sections
        const warningGeometry = new THREE.ConeGeometry(1.5, 3, 3);
        const warningMaterial = new THREE.MeshLambertMaterial({ color: 0xff6600 });
        
        const steepZ = startZ + (finishZ - startZ) * 0.3; // 30% down the course
        const warning = new THREE.Mesh(warningGeometry, warningMaterial);
        warning.position.set(-30, 8, steepZ);
        this.scene.add(warning);
    }

    addTechnicalSectionMarkers(startZ, finishZ) {
        // Add markers for technical sections
        const markerGeometry = new THREE.BoxGeometry(1, 4, 0.5);
        const markerMaterial = new THREE.MeshLambertMaterial({ color: 0xff0000 });
        
        const technicalZ = startZ + (finishZ - startZ) * 0.6; // 60% down the course
        for (let i = 0; i < 2; i++) {
            const marker = new THREE.Mesh(markerGeometry, markerMaterial);
            marker.position.set((i === 0 ? -40 : 40), 6, technicalZ);
            this.scene.add(marker);
        }
    }

    addJumpMarkers(startZ, finishZ) {
        // Add markers for jump sections
        const jumpGeometry = new THREE.CylinderGeometry(0.5, 1, 5);
        const jumpMaterial = new THREE.MeshLambertMaterial({ color: 0x00ff00 });
        
        const jumpZ = startZ + (finishZ - startZ) * 0.4; // 40% down the course
        const jumpMarker = new THREE.Mesh(jumpGeometry, jumpMaterial);
        jumpMarker.position.set(0, 8, jumpZ);
        this.scene.add(jumpMarker);
    }
}
