class Terrain {
    constructor(scene) {
        this.scene = scene;
        this.width = 2000;
        this.depth = 4000;
        this.segments = 200;
        this.heightData = [];
        this.mesh = null;
        
        this.generateTerrain();
        this.createSkybox();
        this.addLighting();
    }

    generateTerrain() {
        // Create height map for alpine terrain
        const geometry = new THREE.PlaneGeometry(this.width, this.depth, this.segments, this.segments * 2);
        
        // Generate realistic alpine slope with varying steepness
        const vertices = geometry.attributes.position.array;
        this.heightData = [];
        
        for (let i = 0; i < vertices.length; i += 3) {
            const x = vertices[i];
            const z = vertices[i + 2];
            
            // Create main slope descending from back to front
            let height = (z / this.depth) * 1200; // 1200m vertical drop for downhill
            
            // Add terrain variation with Perlin-like noise
            height += Math.sin(x * 0.01) * 50;
            height += Math.cos(z * 0.008) * 30;
            height += Math.sin(x * 0.005 + z * 0.003) * 20;
            
            // Add some bumps and moguls
            height += Math.sin(x * 0.02) * Math.cos(z * 0.015) * 15;
            
            // Ensure minimum slope for racing
            height = Math.max(height, (z / this.depth) * 800);
            
            vertices[i + 1] = height;
            this.heightData.push(height);
        }
        
        geometry.attributes.position.needsUpdate = true;
        geometry.computeVertexNormals();
        
        // Create snow material with realistic appearance
        const material = new THREE.MeshLambertMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0.95
        });
        
        // Add texture for snow surface
        const textureLoader = new THREE.TextureLoader();
        material.map = this.createSnowTexture();
        
        this.mesh = new THREE.Mesh(geometry, material);
        this.mesh.rotation.x = -Math.PI / 2;
        this.mesh.receiveShadow = true;
        this.scene.add(this.mesh);
        
        // Add trees and alpine scenery
        this.addTrees();
        this.addRocks();
    }

    createSnowTexture() {
        // Create procedural snow texture
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 512;
        const ctx = canvas.getContext('2d');
        
        // Base snow color
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, 512, 512);
        
        // Add snow texture details
        for (let i = 0; i < 1000; i++) {
            const x = Math.random() * 512;
            const y = Math.random() * 512;
            const size = Math.random() * 3 + 1;
            
            ctx.fillStyle = `rgba(240, 248, 255, ${Math.random() * 0.5 + 0.3})`;
            ctx.beginPath();
            ctx.arc(x, y, size, 0, Math.PI * 2);
            ctx.fill();
        }
        
        const texture = new THREE.CanvasTexture(canvas);
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.repeat.set(20, 40);
        
        return texture;
    }

    addTrees() {
        const treeGeometry = new THREE.ConeGeometry(8, 25, 8);
        const treeMaterial = new THREE.MeshLambertMaterial({ color: 0x0d4d0d });
        
        const trunkGeometry = new THREE.CylinderGeometry(2, 3, 8);
        const trunkMaterial = new THREE.MeshLambertMaterial({ color: 0x4a2c2a });
        
        // Add trees along the sides of the course
        for (let i = 0; i < 150; i++) {
            const x = (Math.random() - 0.5) * this.width * 0.8;
            const z = (Math.random() - 0.5) * this.depth;
            
            // Don't place trees in the center racing area
            if (Math.abs(x) < 100) continue;
            
            const height = this.getHeightAt(x, z);
            
            // Tree trunk
            const trunk = new THREE.Mesh(trunkGeometry, trunkMaterial);
            trunk.position.set(x, height + 4, z);
            trunk.castShadow = true;
            this.scene.add(trunk);
            
            // Tree top
            const tree = new THREE.Mesh(treeGeometry, treeMaterial);
            tree.position.set(x, height + 20, z);
            tree.castShadow = true;
            this.scene.add(tree);
        }
    }

    addRocks() {
        const rockGeometry = new THREE.DodecahedronGeometry(5);
        const rockMaterial = new THREE.MeshLambertMaterial({ color: 0x666666 });
        
        for (let i = 0; i < 50; i++) {
            const x = (Math.random() - 0.5) * this.width * 0.9;
            const z = (Math.random() - 0.5) * this.depth;
            
            // Don't place rocks in the racing line
            if (Math.abs(x) < 80) continue;
            
            const height = this.getHeightAt(x, z);
            const scale = Math.random() * 0.5 + 0.5;
            
            const rock = new THREE.Mesh(rockGeometry, rockMaterial);
            rock.position.set(x, height + 2.5 * scale, z);
            rock.scale.setScalar(scale);
            rock.rotation.set(
                Math.random() * Math.PI,
                Math.random() * Math.PI,
                Math.random() * Math.PI
            );
            rock.castShadow = true;
            this.scene.add(rock);
        }
    }

    createSkybox() {
        const skyGeometry = new THREE.SphereGeometry(5000, 32, 32);
        const skyMaterial = new THREE.MeshBasicMaterial({
            color: 0x87CEEB,
            side: THREE.BackSide
        });
        
        const sky = new THREE.Mesh(skyGeometry, skyMaterial);
        this.scene.add(sky);
        
        // Add mountains in the distance
        this.addDistantMountains();
    }

    addDistantMountains() {
        const mountainGeometry = new THREE.ConeGeometry(200, 800, 8);
        const mountainMaterial = new THREE.MeshLambertMaterial({ 
            color: 0x8B7D6B,
            transparent: true,
            opacity: 0.7
        });
        
        for (let i = 0; i < 8; i++) {
            const angle = (i / 8) * Math.PI * 2;
            const distance = 3000;
            const x = Math.cos(angle) * distance;
            const z = Math.sin(angle) * distance;
            
            const mountain = new THREE.Mesh(mountainGeometry, mountainMaterial);
            mountain.position.set(x, 400, z);
            mountain.scale.y = Math.random() * 0.5 + 0.8;
            this.scene.add(mountain);
        }
    }

    addLighting() {
        // Ambient light for overall illumination
        const ambientLight = new THREE.AmbientLight(0x404040, 0.6);
        this.scene.add(ambientLight);
        
        // Directional light (sun)
        const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
        directionalLight.position.set(100, 500, 200);
        directionalLight.castShadow = true;
        
        // Configure shadow properties
        directionalLight.shadow.mapSize.width = 2048;
        directionalLight.shadow.mapSize.height = 2048;
        directionalLight.shadow.camera.near = 0.5;
        directionalLight.shadow.camera.far = 1000;
        directionalLight.shadow.camera.left = -500;
        directionalLight.shadow.camera.right = 500;
        directionalLight.shadow.camera.top = 500;
        directionalLight.shadow.camera.bottom = -500;
        
        this.scene.add(directionalLight);
        
        // Add fog for atmospheric effect
        this.scene.fog = new THREE.Fog(0x87CEEB, 1000, 4000);
    }

    getHeightAt(x, z) {
        // Convert world coordinates to terrain grid coordinates
        const gridX = Math.floor(((x + this.width / 2) / this.width) * this.segments);
        const gridZ = Math.floor(((z + this.depth / 2) / this.depth) * (this.segments * 2));
        
        const index = gridZ * (this.segments + 1) + gridX;
        
        if (index >= 0 && index < this.heightData.length) {
            return this.heightData[index];
        }
        
        return 0;
    }

    getNormalAt(x, z) {
        const offset = 5;
        const hL = this.getHeightAt(x - offset, z);
        const hR = this.getHeightAt(x + offset, z);
        const hD = this.getHeightAt(x, z - offset);
        const hU = this.getHeightAt(x, z + offset);
        
        const normal = new THREE.Vector3(hL - hR, 2 * offset, hD - hU);
        normal.normalize();
        
        return normal;
    }
}
