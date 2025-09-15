/**
 * FIS World Cup Venue Manager
 * Manages authentic World Cup venues and their course specifications
 */

class VenueManager {
    constructor() {
        this.venues = null;
        this.currentVenue = null;
        this.loadVenues();
    }

    /**
     * Load venues from venues.json
     */
    async loadVenues() {
        try {
            const response = await fetch('venues.json');
            const data = await response.json();
            // Extract venues from the worldCupVenues wrapper
            this.venues = data.worldCupVenues || data;
        } catch (error) {
            console.error('Failed to load venues:', error);
            // Fallback to default venues if file not found
            this.venues = this.getDefaultVenues();
        }
    }

    /**
     * Get venues for a specific discipline
     */
    getVenuesForDiscipline(discipline) {
        if (!this.venues) return [];
        
        const disciplineKey = this.mapDisciplineName(discipline);
        return this.venues[disciplineKey] || [];
    }

    /**
     * Map discipline names to venue data keys
     */
    mapDisciplineName(discipline) {
        const mapping = {
            'downhill': 'downhill',
            'superG': 'superG',
            'giantSlalom': 'giantSlalom',
            'slalom': 'slalom'
        };
        return mapping[discipline] || discipline;
    }

    /**
     * Get venue by name and discipline
     */
    getVenue(discipline, venueName) {
        const venues = this.getVenuesForDiscipline(discipline);
        return venues.find(venue => venue.name === venueName);
    }

    /**
     * Set current venue for course generation
     */
    setCurrentVenue(discipline, venueName) {
        this.currentVenue = this.getVenue(discipline, venueName);
        return this.currentVenue;
    }

    /**
     * Get current venue
     */
    getCurrentVenue() {
        return this.currentVenue;
    }

    /**
     * Generate course specifications based on venue data
     */
    generateCourseSpec(discipline, venueName = null) {
        let venue = null;
        
        if (venueName) {
            venue = this.getVenue(discipline, venueName);
        } else if (this.currentVenue) {
            venue = this.currentVenue;
        }

        // If no specific venue, use discipline defaults
        if (!venue) {
            return this.getDefaultCourseSpec(discipline);
        }

        // Generate course spec from venue data
        return {
            name: venue.name,
            country: venue.country,
            verticalDrop: venue.verticalDrop,
            courseLength: venue.courseLength,
            maxGradient: venue.maxGradient,
            startAltitude: venue.startAltitude || this.estimateStartAltitude(venue),
            finishAltitude: venue.finishAltitude || (venue.startAltitude - venue.verticalDrop),
            characteristics: venue.characteristics || [],
            gates: this.calculateGateCount(discipline, venue),
            terrain: this.generateTerrainProfile(venue),
            weather: venue.weather || this.getDefaultWeather()
        };
    }

    /**
     * Calculate gate count based on venue and discipline
     */
    calculateGateCount(discipline, venue) {
        const baseGates = {
            downhill: { min: 35, max: 45 },
            superG: { min: 35, max: 50 },
            giantSlalom: { min: 56, max: 70 },
            slalom: { min: 55, max: 75 }
        };

        const gates = baseGates[discipline] || baseGates.giantSlalom;
        
        // Adjust based on course length
        const lengthFactor = venue.courseLength / 2000; // Normalize to 2km
        const gateCount = Math.round(gates.min + (gates.max - gates.min) * lengthFactor);
        
        return Math.max(gates.min, Math.min(gates.max, gateCount));
    }

    /**
     * Generate terrain profile from venue data
     */
    generateTerrainProfile(venue) {
        const profile = {
            steepSections: [],
            flatSections: [],
            jumps: [],
            compressions: []
        };

        // Parse characteristics to generate terrain features
        if (venue.characteristics) {
            venue.characteristics.forEach(char => {
                const lowerChar = char.toLowerCase();
                
                if (lowerChar.includes('steep') || lowerChar.includes('gradient')) {
                    profile.steepSections.push({
                        position: Math.random() * 0.8 + 0.1, // 10-90% down course
                        intensity: venue.maxGradient / 100
                    });
                }
                
                if (lowerChar.includes('jump') || lowerChar.includes('compression')) {
                    profile.jumps.push({
                        position: Math.random() * 0.6 + 0.2, // 20-80% down course
                        height: Math.random() * 3 + 1 // 1-4m jump
                    });
                }
                
                if (lowerChar.includes('flat') || lowerChar.includes('gliding')) {
                    profile.flatSections.push({
                        position: Math.random() * 0.4 + 0.6, // 60-100% down course
                        length: Math.random() * 200 + 100 // 100-300m flat
                    });
                }
            });
        }

        return profile;
    }

    /**
     * Estimate start altitude if not provided
     */
    estimateStartAltitude(venue) {
        // Estimate based on typical alpine resort altitudes and vertical drop
        const baseAltitude = 1500; // Typical mid-mountain altitude
        return baseAltitude + venue.verticalDrop;
    }

    /**
     * Get default weather conditions
     */
    getDefaultWeather() {
        return {
            temperature: -5, // Celsius
            windSpeed: 10, // km/h
            visibility: 'good',
            snowCondition: 'packed powder'
        };
    }

    /**
     * Get default course specification for discipline
     */
    getDefaultCourseSpec(discipline) {
        const defaults = {
            downhill: {
                name: 'Generic Downhill',
                verticalDrop: 800,
                courseLength: 3000,
                maxGradient: 30,
                gates: 40
            },
            superG: {
                name: 'Generic Super G',
                verticalDrop: 500,
                courseLength: 2000,
                maxGradient: 25,
                gates: 45
            },
            giantSlalom: {
                name: 'Generic Giant Slalom',
                verticalDrop: 350,
                courseLength: 1500,
                maxGradient: 20,
                gates: 60
            },
            slalom: {
                name: 'Generic Slalom',
                verticalDrop: 200,
                courseLength: 800,
                maxGradient: 15,
                gates: 65
            }
        };

        return defaults[discipline] || defaults.giantSlalom;
    }

    /**
     * Fallback venues if venues.json fails to load
     */
    getDefaultVenues() {
        return {
            downhill: [
                {
                    name: "Kitzbühel Hahnenkamm",
                    country: "Austria",
                    verticalDrop: 860,
                    courseLength: 3312,
                    maxGradient: 85,
                    characteristics: ["Steep Mausefalle", "Compression jumps", "High speed gliding sections"]
                }
            ],
            superG: [
                {
                    name: "Sölden Rettenbach",
                    country: "Austria", 
                    verticalDrop: 565,
                    courseLength: 1930,
                    maxGradient: 27,
                    characteristics: ["Glacier racing", "Consistent gradient", "Technical turns"]
                }
            ],
            giantSlalom: [
                {
                    name: "Adelboden Chuenisbärgli",
                    country: "Switzerland",
                    verticalDrop: 480,
                    courseLength: 1500,
                    maxGradient: 32,
                    characteristics: ["Steep wall section", "Technical terrain", "Rhythm changes"]
                }
            ],
            slalom: [
                {
                    name: "Levi Black",
                    country: "Finland",
                    verticalDrop: 170,
                    courseLength: 800,
                    maxGradient: 22,
                    characteristics: ["Consistent pitch", "Good visibility", "Firm snow conditions"]
                }
            ]
        };
    }

    /**
     * Get random venue for discipline
     */
    getRandomVenue(discipline) {
        const venues = this.getVenuesForDiscipline(discipline);
        if (venues.length === 0) return null;
        
        const randomIndex = Math.floor(Math.random() * venues.length);
        return venues[randomIndex];
    }

    /**
     * Get venue statistics
     */
    getVenueStats() {
        if (!this.venues) return null;
        
        const stats = {};
        Object.keys(this.venues).forEach(discipline => {
            stats[discipline] = {
                count: this.venues[discipline].length,
                venues: this.venues[discipline].map(v => v.name)
            };
        });
        
        return stats;
    }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = VenueManager;
}
