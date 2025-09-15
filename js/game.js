class SkiGame {
    constructor() {
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.terrain = null;
        this.course = null;
        this.skier = null;
        this.physics = null;
        this.venueManager = null;
        
        // Initialize game
        this.init();
        
        // Make game instance globally available for inline event handlers
        window.game = this;

        // Game state
        this.gameState = 'menu'; // menu, racing, finished
        this.currentDiscipline = null;
        this.currentVenue = null;
        this.raceStartTime = 0;
        this.raceTime = 0;
        this.gatesPassed = 0;
        this.penalties = 0;
        this.currentGateIndex = -1;
        
        // Performance tracking
        this.lastTime = 0;
        this.frameCount = 0;
        
        this.init().catch(error => {
            console.error('Failed to initialize game:', error);
        });
    }

    async init() {
        this.setupRenderer();
        this.setupScene();
        this.setupPhysics();
        await this.setupVenueManager();
        this.setupEventListeners();
        this.animate();
    }

    setupRenderer() {
        const canvas = document.getElementById('canvas');
        this.renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setClearColor(0x87CEEB);
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        
        // Setup camera
        this.camera = new THREE.PerspectiveCamera(
            75, 
            window.innerWidth / window.innerHeight, 
            0.1, 
            5000
        );
    }

    setupScene() {
        this.scene = new THREE.Scene();
        
        // Create terrain
        this.terrain = new Terrain(this.scene);
        
        // Create skier (will be recreated with proper discipline in startRace)
        this.skier = new Skier(this.scene, this.terrain, this.camera, 'downhill');
        
        // Position camera at start
        this.camera.position.set(0, 100, -1800);
        this.camera.lookAt(0, 0, -1900);
    }

    setupPhysics() {
        this.physics = new Physics();
    }

    async setupVenueManager() {
        this.venueManager = new VenueManager();
        await this.venueManager.loadVenues();
        this.populateVenueSelectors();
    }

    setupEventListeners() {
        // Window resize
        window.addEventListener('resize', () => {
            this.camera.aspect = window.innerWidth / window.innerHeight;
            this.camera.updateProjectionMatrix();
            this.renderer.setSize(window.innerWidth, window.innerHeight);
        });

        // ESC key to return to menu
        document.addEventListener('keydown', (event) => {
            if (event.code === 'Escape') {
                this.showMenu();
            }
        });
    }

    showCourseInspection(discipline, venueName = null) {
        this.currentDiscipline = discipline;
        this.selectedVenueName = venueName;
        
        // Release pointer lock to ensure mouse cursor is visible
        if (document.pointerLockElement) {
            document.exitPointerLock();
        }
        
        // Show cursor for inspection interaction
        document.getElementById('canvas').classList.remove('racing');
        
        // Hide menu
        document.getElementById('disciplineMenu').classList.add('hidden');
        
        // Generate course for inspection
        const courseSpec = this.venueManager ? 
            this.venueManager.generateCourseSpec(discipline, venueName) : null;
        this.inspectionCourse = new Course(this.scene, this.terrain, discipline, courseSpec);
        
        // Show course inspection screen
        this.displayCourseInspection(courseSpec);
        document.getElementById('courseInspection').style.display = 'block';
        
        // Initialize flyover view and setup controls after screen is displayed
        setTimeout(() => {
            this.initializeFlyoverView(courseSpec);
        }, 100);
        
        // Setup controls with a longer delay to ensure DOM is ready
        setTimeout(() => {
            this.setupFlyoverControls();
        }, 300);
    }

    displayCourseInspection(courseSpec) {
        const venue = this.venueManager.getVenue(this.currentDiscipline, this.selectedVenueName);
        
        // Update course header
        document.getElementById('courseVenueName').textContent = 
            venue ? `${venue.name} - ${venue.courseName}` : 'Training Course';
        document.getElementById('courseDiscipline').textContent = 
            this.currentDiscipline.replace(/([A-Z])/g, ' $1').trim().toUpperCase();
        
        // Update course stats
        document.getElementById('courseVerticalDrop').textContent = `${courseSpec.verticalDrop}m`;
        document.getElementById('courseLengthStat').textContent = `${courseSpec.courseLength}m`;
        document.getElementById('courseTotalGates').textContent = courseSpec.gates;
        document.getElementById('courseMaxGradient').textContent = `${courseSpec.maxGradient}%`;
        
        // Update course sections
        this.updateCourseSections(courseSpec);
        
        // Update conditions
        this.updateCourseConditions(courseSpec);
    }

    initializeFlyoverView(courseSpec) {
        const canvas = document.getElementById('courseFlyoverCanvas');
        console.log('Initializing flyover view...');
        console.log('Canvas found:', !!canvas);
        
        if (!canvas) {
            console.error('Flyover canvas not found!');
            return;
        }

        // Create separate Three.js scene for flyover
        this.flyoverScene = new THREE.Scene();
        this.flyoverCamera = new THREE.PerspectiveCamera(75, canvas.width / canvas.height, 0.1, 2000);
        this.flyoverRenderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true });
        this.flyoverRenderer.setSize(700, 300); // Update canvas size to match new dimensions
        this.flyoverRenderer.setClearColor(0x87CEEB, 0.3); // Sky blue with transparency
        
        console.log('Flyover renderer created:', !!this.flyoverRenderer);
        console.log('Flyover scene created:', !!this.flyoverScene);

        // Add lighting
        const ambientLight = new THREE.AmbientLight(0x404040, 0.6);
        this.flyoverScene.add(ambientLight);
        const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
        directionalLight.position.set(50, 100, 50);
        this.flyoverScene.add(directionalLight);

        // Create simplified terrain for flyover
        this.createFlyoverTerrain(courseSpec);
        
        // Generate and display gates with proper positioning
        this.createFlyoverGates(courseSpec);

        // Set initial camera position (overhead view)
        this.flyoverCamera.position.set(0, 200, -1800);
        this.flyoverCamera.lookAt(0, 0, -1000);

        // Render initial view with a test cube to verify rendering
        const testGeometry = new THREE.BoxGeometry(50, 50, 50);
        const testMaterial = new THREE.MeshBasicMaterial({ color: 0xff0000 });
        const testCube = new THREE.Mesh(testGeometry, testMaterial);
        testCube.position.set(0, 25, -1000);
        this.flyoverScene.add(testCube);
        
        this.flyoverRenderer.render(this.flyoverScene, this.flyoverCamera);
        console.log('Initial flyover view rendered with test cube');
    }

    createFlyoverTerrain(courseSpec) {
        // Create simplified terrain geometry
        const terrainGeometry = new THREE.PlaneGeometry(400, 2000, 50, 100);
        const terrainMaterial = new THREE.MeshLambertMaterial({ 
            color: 0xffffff, 
            transparent: true, 
            opacity: 0.8 
        });

        // Modify terrain vertices to create slope
        const vertices = terrainGeometry.attributes.position.array;
        for (let i = 0; i < vertices.length; i += 3) {
            const z = vertices[i + 2];
            // Create slope based on vertical drop
            vertices[i + 1] = (z + 1000) * (courseSpec.verticalDrop / 2000);
        }
        terrainGeometry.attributes.position.needsUpdate = true;
        terrainGeometry.computeVertexNormals();

        const terrain = new THREE.Mesh(terrainGeometry, terrainMaterial);
        terrain.rotation.x = -Math.PI / 2;
        this.flyoverScene.add(terrain);
    }

    createFlyoverGates(courseSpec) {
        if (!this.inspectionCourse || !this.inspectionCourse.gates) return;

        // Clear existing gates
        this.flyoverGates = [];

        // Create gate materials
        const redMaterial = new THREE.MeshPhongMaterial({ color: 0xff0000 });
        const blueMaterial = new THREE.MeshPhongMaterial({ color: 0x0000ff });

        this.inspectionCourse.gates.forEach((gate, index) => {
            // Create gate poles
            const poleGeometry = new THREE.CylinderGeometry(0.5, 0.5, 8);
            const isRed = index % 2 === 0;
            const material = isRed ? redMaterial : blueMaterial;

            // Get gate width from discipline rules
            const rules = this.inspectionCourse.disciplineRules[this.inspectionCourse.discipline];
            const gateWidth = rules ? rules.gateWidth : 4; // Default 4m gate width

            // Left pole - positioned to the left of gate center
            const leftPole = new THREE.Mesh(poleGeometry, material);
            leftPole.position.set(
                gate.position.x - gateWidth / 2,
                gate.position.y + 4,
                gate.position.z
            );
            this.flyoverScene.add(leftPole);

            // Right pole - positioned to the right of gate center
            const rightPole = new THREE.Mesh(poleGeometry, material);
            rightPole.position.set(
                gate.position.x + gateWidth / 2,
                gate.position.y + 4,
                gate.position.z
            );
            this.flyoverScene.add(rightPole);

            // Gate number
            this.createGateNumber(gate.position, gate.number || index + 1);

            this.flyoverGates.push({ leftPole, rightPole, gate });
        });
    }

    createGateNumber(position, number) {
        // Create a simple text sprite for gate numbers
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        canvas.width = 64;
        canvas.height = 64;
        
        context.fillStyle = '#000000';
        context.fillRect(0, 0, 64, 64);
        context.fillStyle = '#ffffff';
        context.font = 'bold 32px Arial';
        context.textAlign = 'center';
        context.fillText(number.toString(), 32, 42);

        const texture = new THREE.CanvasTexture(canvas);
        const spriteMaterial = new THREE.SpriteMaterial({ map: texture });
        const sprite = new THREE.Sprite(spriteMaterial);
        
        sprite.position.copy(position);
        sprite.position.y += 10;
        sprite.scale.set(8, 8, 1);
        
        this.flyoverScene.add(sprite);
    }

    setupFlyoverControls() {
        this.flyoverAnimating = false;
        this.flyoverProgress = 0;

        // Wait a bit longer for DOM to be ready
        setTimeout(() => {
            // Play flyover button
            const playButton = document.getElementById('playFlyover');
            const resetButton = document.getElementById('resetFlyover');
            
            console.log('Setting up flyover controls...');
            console.log('Play button found:', !!playButton);
            console.log('Reset button found:', !!resetButton);
            
            if (playButton) {
                // Test button properties
                console.log('Button element:', playButton);
                console.log('Button style display:', playButton.style.display);
                console.log('Button disabled:', playButton.disabled);
                console.log('Button pointer-events:', getComputedStyle(playButton).pointerEvents);
                
                // Clear any existing handlers and add new one
                playButton.onclick = (e) => {
                    e.preventDefault();
                    console.log('Play Flyover button clicked!');
                    this.startFlyoverAnimation();
                };
                
                // Also add addEventListener as backup
                playButton.addEventListener('click', (e) => {
                    console.log('Play Flyover button clicked via addEventListener!');
                });
                
                // Add mousedown event to test if ANY events work
                playButton.addEventListener('mousedown', (e) => {
                    console.log('Play Flyover button mousedown detected!');
                });
                
                console.log('Play Flyover button event handler attached');
            } else {
                console.error('Play Flyover button not found');
            }

            // Reset view button
            if (resetButton) {
                resetButton.onclick = (e) => {
                    e.preventDefault();
                    console.log('Reset Flyover button clicked!');
                    this.resetFlyoverView();
                };
                console.log('Reset Flyover button event handler attached');
            } else {
                console.error('Reset Flyover button not found');
            }

            // Start Race from flyover button
            const startRaceButton = document.getElementById('startRaceFromFlyover');
            if (startRaceButton) {
                startRaceButton.onclick = (e) => {
                    e.preventDefault();
                    console.log('Start Race from flyover clicked!');
                    this.startRaceFromInspection();
                };
                console.log('Start Race from flyover button event handler attached');
            } else {
                console.error('Start Race from flyover button not found');
            }
        }, 200);
    }

    startFlyoverAnimation() {
        console.log('startFlyoverAnimation called');
        console.log('Current state:', {
            animating: this.flyoverAnimating,
            renderer: !!this.flyoverRenderer,
            scene: !!this.flyoverScene,
            camera: !!this.flyoverCamera
        });
        
        if (this.flyoverAnimating) {
            console.log('Animation already running, stopping first');
            this.flyoverAnimating = false;
            return;
        }
        
        if (!this.flyoverRenderer || !this.flyoverScene || !this.flyoverCamera) {
            console.error('Flyover components not initialized properly');
            // Try to reinitialize
            const courseSpec = this.venueManager ? 
                this.venueManager.generateCourseSpec(this.currentDiscipline, this.selectedVenueName) : null;
            this.initializeFlyoverView(courseSpec);
            return;
        }
        
        console.log('Starting flyover animation');
        this.flyoverAnimating = true;
        this.flyoverProgress = 0;
        
        const animate = () => {
            if (!this.flyoverAnimating) {
                console.log('Animation stopped');
                return;
            }
            
            this.flyoverProgress += 0.01;
            if (this.flyoverProgress % 0.1 < 0.01) { // Log every 10% progress
                console.log('Animation progress:', Math.round(this.flyoverProgress * 100) + '%');
            }
            
            // Camera follows course path
            const z = -1900 + (this.flyoverProgress * 1800);
            const height = 50 + Math.sin(this.flyoverProgress * Math.PI) * 30;
            const sideOffset = Math.sin(this.flyoverProgress * 4) * 20;
            
            this.flyoverCamera.position.set(sideOffset, height, z);
            this.flyoverCamera.lookAt(sideOffset * 0.5, 0, z + 100);
            
            this.flyoverRenderer.render(this.flyoverScene, this.flyoverCamera);
            
            if (this.flyoverProgress < 1) {
                requestAnimationFrame(animate);
            } else {
                this.flyoverAnimating = false;
                console.log('Flyover animation completed');
            }
        };
        
        animate();
    }

    resetFlyoverView() {
        console.log('resetFlyoverView called');
        this.flyoverAnimating = false;
        if (this.flyoverCamera && this.flyoverRenderer && this.flyoverScene) {
            this.flyoverCamera.position.set(0, 200, -1800);
            this.flyoverCamera.lookAt(0, 0, -1000);
            this.flyoverRenderer.render(this.flyoverScene, this.flyoverCamera);
            console.log('Flyover view reset to overhead position');
        } else {
            console.error('Flyover components not available for reset');
        }
    }

    cleanupFlyoverScene() {
        if (this.flyoverScene) {
            // Stop any ongoing animation
            this.flyoverAnimating = false;
            
            // Dispose of geometries and materials
            this.flyoverScene.traverse((object) => {
                if (object.geometry) {
                    object.geometry.dispose();
                }
                if (object.material) {
                    if (Array.isArray(object.material)) {
                        object.material.forEach(material => material.dispose());
                    } else {
                        object.material.dispose();
                    }
                }
            });
            
            // Clear the scene
            while (this.flyoverScene.children.length > 0) {
                this.flyoverScene.remove(this.flyoverScene.children[0]);
            }
            
            // Dispose of renderer
            if (this.flyoverRenderer) {
                this.flyoverRenderer.dispose();
                this.flyoverRenderer = null;
            }
            
            this.flyoverScene = null;
            this.flyoverCamera = null;
            this.flyoverGates = null;
        }
    }

    updateCourseSections(courseSpec) {
        const sectionsList = document.getElementById('courseSectionsList');
        sectionsList.innerHTML = '';
        
        const sections = [
            { name: 'Start Area', description: 'Steep initial section with technical gates' },
            { name: 'Upper Section', description: `Gates ${Math.floor(courseSpec.gates * 0.1)}-${Math.floor(courseSpec.gates * 0.4)}` },
            { name: 'Middle Section', description: `Gates ${Math.floor(courseSpec.gates * 0.4)}-${Math.floor(courseSpec.gates * 0.7)}` },
            { name: 'Lower Section', description: `Gates ${Math.floor(courseSpec.gates * 0.7)}-${courseSpec.gates}` },
            { name: 'Finish Area', description: 'Final sprint to finish line' }
        ];
        
        if (courseSpec.terrain && courseSpec.terrain.characteristics) {
            courseSpec.terrain.characteristics.forEach(char => {
                switch (char) {
                    case 'steep':
                        sections.push({ name: 'Steep Section', description: 'Maximum gradient area - high speed' });
                        break;
                    case 'technical':
                        sections.push({ name: 'Technical Section', description: 'Tight gate sequence requiring precision' });
                        break;
                    case 'jump':
                        sections.push({ name: 'Jump Section', description: 'Compression and air time' });
                        break;
                }
            });
        }
        
        sections.forEach(section => {
            const sectionDiv = document.createElement('div');
            sectionDiv.className = 'section-item';
            sectionDiv.innerHTML = `<strong>${section.name}:</strong> ${section.description}`;
            sectionsList.appendChild(sectionDiv);
        });
    }

    updateCourseConditions(courseSpec) {
        const weather = courseSpec.weather || { condition: 'Clear', temperature: -5, wind: 'Light' };
        
        document.getElementById('courseWeather').innerHTML = `
            <strong>Weather:</strong> ${weather.condition} | 
            <strong>Temperature:</strong> ${weather.temperature}°C | 
            <strong>Wind:</strong> ${weather.wind}
        `;
        
        document.getElementById('courseSnow').innerHTML = `
            <strong>Snow:</strong> Hard packed | 
            <strong>Visibility:</strong> Excellent | 
            <strong>Course Condition:</strong> Fast
        `;
    }

    startRace(discipline, venueName = null) {
        this.currentDiscipline = discipline;
        this.gameState = 'racing';
        
        // Set current venue if specified
        if (venueName && this.venueManager) {
            this.currentVenue = this.venueManager.setCurrentVenue(discipline, venueName);
        }
        
        // Clean up flyover scene
        this.cleanupFlyoverScene();
        
        // Hide cursor for racing
        document.getElementById('canvas').classList.add('racing');
        
        // Hide menu and inspection
        document.getElementById('disciplineMenu').classList.add('hidden');
        document.getElementById('courseInspection').style.display = 'none';
        document.getElementById('gameHUD').classList.remove('hidden');
        document.getElementById('speedometer').classList.remove('hidden');
        document.getElementById('instructions').classList.remove('hidden');
        
        // Remove old skier and create new one with correct discipline
        if (this.skier) {
            this.scene.remove(this.skier.leftSki);
            this.scene.remove(this.skier.rightSki);
            this.scene.remove(this.skier.leftPole);
            this.scene.remove(this.skier.rightPole);
        }
        
        // Create new skier with FIS-compliant equipment for the discipline
        this.skier = new Skier(this.scene, this.terrain, this.camera, discipline);
        
        // Use existing course from inspection or generate new one
        if (this.inspectionCourse) {
            this.course = this.inspectionCourse;
            this.inspectionCourse = null;
        } else {
            const courseSpec = this.venueManager ? 
                this.venueManager.generateCourseSpec(discipline, venueName) : null;
            this.course = new Course(this.scene, this.terrain, discipline, courseSpec);
        }
        
        // Position skier at start
        const startPosition = new THREE.Vector3(0, 0, -1900);
        startPosition.y = this.terrain.getHeightAt(startPosition.x, startPosition.z) + 0.1;
        this.skier.reset(startPosition);
        
        // Reset race state
        this.raceStartTime = Date.now();
        this.raceTime = 0;
        this.gatesPassed = 0;
        this.penalties = 0;
        this.currentGateIndex = -1;
        
        // Update UI
        this.updateUI();
        
        // Request pointer lock for first-person controls
        document.body.requestPointerLock();
    }

    /**
     * Populate venue selectors with World Cup venues
     */
    populateVenueSelectors() {
        if (!this.venueManager) return;
        
        const disciplines = ['downhill', 'superG', 'giantSlalom', 'slalom'];
        
        disciplines.forEach(discipline => {
            const selectId = discipline + 'VenueSelect';
            const select = document.getElementById(selectId);
            
            if (!select) {
                console.warn(`Venue selector not found: ${selectId}`);
                return;
            }
            
            // Clear existing options except first
            select.innerHTML = '<option value="">Select a venue...</option>';
            
            // Get venues for this discipline
            const venues = this.venueManager.getVenuesForDiscipline(discipline);
            
            venues.forEach(venue => {
                const option = document.createElement('option');
                option.value = venue.name;
                option.textContent = `${venue.name} (${venue.country})`;
                select.appendChild(option);
            });
            
            // Select first venue by default
            if (venues.length > 0) {
                select.selectedIndex = 1;
                this.updateVenueInfo(discipline, select.value);
            }
        });
    }

    /**
     * Update venue information display
     */
    updateVenueInfo(discipline, venueName = null) {
        const selectId = discipline + 'VenueSelect';
        const infoId = discipline + 'VenueInfo';
        
        const select = document.getElementById(selectId);
        const infoDiv = document.getElementById(infoId);
        
        if (!select || !infoDiv) {
            return;
        }
        
        // Use provided venue name or get from select element
        const selectedVenue = venueName || select.value;
        
        if (!selectedVenue) {
            infoDiv.innerHTML = '';
            return;
        }
        
        const venue = this.venueManager.getVenue(discipline, selectedVenue);
        
        if (!venue) {
            return;
        }
        
        infoDiv.innerHTML = `
            📍 ${venue.country} | 
            ⬇️ ${venue.verticalDrop}m drop | 
            📏 ${venue.courseLength}m length | 
            📐 ${venue.maxGradient}% max gradient
        `;
    }

    showMenu() {
        this.gameState = 'menu';
        
        // Clean up flyover scene
        this.cleanupFlyoverScene();
        
        // Show cursor for menu interaction
        document.getElementById('canvas').classList.remove('racing');
        
        // Show menu and hide game UI
        document.getElementById('disciplineMenu').classList.remove('hidden');
        document.getElementById('courseInspection').style.display = 'none';
        document.getElementById('gameHUD').classList.add('hidden');
        document.getElementById('speedometer').classList.add('hidden');
        document.getElementById('instructions').classList.add('hidden');
        document.getElementById('raceResults').style.display = 'none';
        
        // Release pointer lock
        if (document.pointerLockElement) {
            document.exitPointerLock();
        }
        
        // Clear course if exists
        if (this.course) {
            this.clearCourse();
            this.course = null;
        }
    }

    clearCourse() {
        // Remove all course elements from scene
        const objectsToRemove = [];
        
        this.scene.traverse((object) => {
            if (object.userData.courseElement) {
                objectsToRemove.push(object);
            }
        });
        
        objectsToRemove.forEach(object => {
            this.scene.remove(object);
        });
    }

    update(deltaTime) {
        if (this.gameState !== 'racing') return;
        
        // Update skier physics
        this.skier.update(deltaTime);
        
        // Update race time
        this.raceTime = (Date.now() - this.raceStartTime) / 1000;
        
        // Check gate collisions
        this.checkGateCollisions();
        
        // Check if race is finished
        this.checkRaceFinish();
        
        // Update UI
        this.updateUI();
        
        // Check course boundaries
        if (!this.physics.checkCourseBounds(this.skier.getPosition(), 100)) {
            this.addPenalty(5, "Course boundary violation");
        }
    }

    checkGateCollisions() {
        if (!this.course) return;
        
        const skierPos = this.skier.getPosition();
        const collision = this.course.checkGateCollision(skierPos, 1);
        
        if (collision) {
            const gate = collision.gate;
            const gateIndex = collision.index;
            
            // Check if gates are being passed in order
            if (gateIndex === this.currentGateIndex + 1) {
                // Correct gate order
                this.gatesPassed++;
                this.currentGateIndex = gateIndex;
                this.showGatePass(gate.number);
            } else if (gateIndex > this.currentGateIndex + 1) {
                // Skipped a gate
                const missedGates = gateIndex - this.currentGateIndex - 1;
                this.addPenalty(50 * missedGates, `Missed ${missedGates} gate(s)`);
                this.gatesPassed++;
                this.currentGateIndex = gateIndex;
            }
        }
    }

    checkRaceFinish() {
        const skierPos = this.skier.getPosition();
        
        // Check if skier reached finish line
        if (this.course && skierPos.z > this.course.finishGate.position.z) {
            this.finishRace();
        }
    }

    finishRace() {
        this.gameState = 'finished';
        
        // Calculate final time
        const finalTime = this.raceTime;
        const totalTime = finalTime + this.penalties;
        
        // Show results
        document.getElementById('finalTime').textContent = `Race Time: ${finalTime.toFixed(2)}s`;
        document.getElementById('finalPenalties').textContent = `Penalties: ${this.penalties.toFixed(2)}s`;
        document.getElementById('totalTime').textContent = `Total Time: ${totalTime.toFixed(2)}s`;
        document.getElementById('raceResults').style.display = 'block';
        
        // Release pointer lock
        if (document.pointerLockElement) {
            document.exitPointerLock();
        }
    }

    addPenalty(seconds, reason) {
        this.penalties += seconds;
        this.showPenaltyMessage(seconds, reason);
    }

    showGatePass(gateNumber) {
        // Visual feedback for passing gates
        const message = document.createElement('div');
        message.textContent = `Gate ${gateNumber}`;
        message.style.position = 'absolute';
        message.style.top = '50%';
        message.style.left = '50%';
        message.style.transform = 'translate(-50%, -50%)';
        message.style.color = '#00ff00';
        message.style.fontSize = '24px';
        message.style.fontWeight = 'bold';
        message.style.textShadow = '2px 2px 4px rgba(0,0,0,0.7)';
        message.style.pointerEvents = 'none';
        message.style.zIndex = '200';
        
        document.body.appendChild(message);
        
        setTimeout(() => {
            document.body.removeChild(message);
        }, 1000);
    }

    showPenaltyMessage(seconds, reason) {
        const message = document.createElement('div');
        message.textContent = `+${seconds}s: ${reason}`;
        message.style.position = 'absolute';
        message.style.top = '40%';
        message.style.left = '50%';
        message.style.transform = 'translate(-50%, -50%)';
        message.style.color = '#ff0000';
        message.style.fontSize = '20px';
        message.style.fontWeight = 'bold';
        message.style.textShadow = '2px 2px 4px rgba(0,0,0,0.7)';
        message.style.pointerEvents = 'none';
        message.style.zIndex = '200';
        
        document.body.appendChild(message);
        
        setTimeout(() => {
            document.body.removeChild(message);
        }, 2000);
    }

    updateUI() {
        if (this.gameState !== 'racing') return;
        
        // Update discipline display
        const disciplineNames = {
            downhill: 'Downhill (DH)',
            superG: 'Super Giant Slalom (Super G)',
            giantSlalom: 'Giant Slalom (GS)',
            slalom: 'Slalom (SL)'
        };
        
        document.getElementById('currentDiscipline').textContent = disciplineNames[this.currentDiscipline];
        document.getElementById('raceTime').textContent = this.raceTime.toFixed(2);
        document.getElementById('gateCount').textContent = this.gatesPassed;
        document.getElementById('totalGates').textContent = this.course ? this.course.gates.length : 0;
        document.getElementById('penalties').textContent = this.penalties.toFixed(2);
        document.getElementById('speed').textContent = Math.round(this.skier.getSpeed());
    }

    animate() {
        requestAnimationFrame(() => this.animate());
        
        const currentTime = performance.now();
        const deltaTime = (currentTime - this.lastTime) / 1000;
        this.lastTime = currentTime;
        
        // Limit delta time to prevent large jumps
        const clampedDeltaTime = Math.min(deltaTime, 1/30);
        
        this.update(clampedDeltaTime);
        this.renderer.render(this.scene, this.camera);
        
        this.frameCount++;
    }
}

// Global functions for HTML event handlers
window.updateVenueInfo = function(discipline, selectElement) {
    if (window.game && window.game.venueManager) {
        window.game.updateVenueInfo(discipline, selectElement.value);
    }
};

window.startRaceWithVenue = function(discipline) {
    if (window.game) {
        const selectElement = document.getElementById(`${discipline}VenueSelect`);
        const venueName = selectElement ? selectElement.value : null;
        window.game.showCourseInspection(discipline, venueName);
    }
};

window.startRaceFromInspection = function() {
    if (window.game) {
        window.game.startRace(window.game.currentDiscipline, window.game.selectedVenueName);
    }
};

// Initialize game when page loads
window.addEventListener('load', () => {
    window.game = new SkiGame();
});
