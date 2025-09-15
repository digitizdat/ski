/**
 * FIS-Compliant Equipment Specifications
 * Based on International Ski and Snowboard Competition Rules (ICR)
 */

class FISEquipment {
    constructor() {
        // FIS ski specifications by discipline (in meters)
        this.skiSpecs = {
            downhill: {
                minLength: 2.18,  // 218cm minimum for men's DH
                maxLength: 2.25,  // 225cm maximum
                waistWidth: 0.065, // 65mm minimum waist width
                tipWidth: 0.095,   // Typical tip width
                tailWidth: 0.085,  // Typical tail width
                sidecut: 45,       // Minimum sidecut radius (meters)
                thickness: 0.015   // Typical ski thickness
            },
            superG: {
                minLength: 2.10,   // 210cm minimum
                maxLength: 2.18,   // 218cm maximum  
                waistWidth: 0.065, // 65mm minimum
                tipWidth: 0.092,
                tailWidth: 0.082,
                sidecut: 35,       // Minimum sidecut radius
                thickness: 0.014
            },
            giantSlalom: {
                minLength: 1.85,   // 185cm minimum for men's GS
                maxLength: 1.95,   // 195cm maximum
                waistWidth: 0.065, // 65mm minimum
                tipWidth: 0.090,
                tailWidth: 0.080,
                sidecut: 27,       // Minimum sidecut radius
                thickness: 0.013
            },
            slalom: {
                minLength: 1.55,   // 155cm minimum for men's SL
                maxLength: 1.65,   // 165cm maximum
                waistWidth: 0.063, // 63mm minimum for slalom
                tipWidth: 0.085,
                tailWidth: 0.075,
                sidecut: 12,       // Minimum sidecut radius
                thickness: 0.012
            }
        };

        // Pole specifications by discipline
        this.poleSpecs = {
            downhill: {
                length: 1.0,       // Shorter for aerodynamics
                bendAngle: 0.4,    // Radians - bent for tuck position
                basketSize: 0.04,  // 4cm diameter basket
                grip: true
            },
            superG: {
                length: 1.1,
                bendAngle: 0.3,
                basketSize: 0.04,
                grip: true
            },
            giantSlalom: {
                length: 1.2,
                bendAngle: 0.2,
                basketSize: 0.05,
                grip: true
            },
            slalom: {
                length: 1.15,
                bendAngle: 0.1,    // Straighter for technical turns
                basketSize: 0.05,
                grip: true
            }
        };

        // Drag coefficients by clothing type (from Elfmark & Bardal research)
        this.clothingSpecs = {
            racesuit: {
                baseDragCoeff: 0.725,    // Reference CD from research
                frontalAreaRef: 0.412,   // Reference frontal area (m²)
                material: "lycra",
                tightness: "race_fit"
            },
            training: {
                baseDragCoeff: 0.85,
                frontalAreaRef: 0.450,
                material: "polyester",
                tightness: "loose_fit"
            }
        };
    }

    /**
     * Get ski specifications for a discipline
     */
    getSkiSpecs(discipline) {
        return this.skiSpecs[discipline] || this.skiSpecs.giantSlalom;
    }

    /**
     * Get pole specifications for a discipline
     */
    getPoleSpecs(discipline) {
        return this.poleSpecs[discipline] || this.poleSpecs.giantSlalom;
    }

    /**
     * Calculate optimal ski length based on skier height and discipline
     */
    calculateOptimalSkiLength(skierHeight, discipline, skill = "expert") {
        const specs = this.getSkiSpecs(discipline);
        let lengthFactor;

        switch(discipline) {
            case 'downhill':
                lengthFactor = skill === "expert" ? 1.05 : 1.02; // Longer for stability
                break;
            case 'superG':
                lengthFactor = skill === "expert" ? 1.03 : 1.00;
                break;
            case 'giantSlalom':
                lengthFactor = skill === "expert" ? 1.00 : 0.98;
                break;
            case 'slalom':
                lengthFactor = skill === "expert" ? 0.95 : 0.92; // Shorter for maneuverability
                break;
            default:
                lengthFactor = 1.00;
        }

        const calculatedLength = skierHeight * lengthFactor;
        
        // Ensure within FIS limits
        return Math.max(specs.minLength, Math.min(specs.maxLength, calculatedLength));
    }

    /**
     * Calculate sidecut radius based on ski dimensions
     */
    calculateSidecutRadius(tipWidth, waistWidth, tailWidth, skiLength) {
        // Simplified sidecut calculation
        const avgWidth = (tipWidth + tailWidth) / 2;
        const sidecutDepth = avgWidth - waistWidth;
        
        if (sidecutDepth <= 0) return Infinity; // Straight ski
        
        // Geometric calculation for sidecut radius
        const chordLength = skiLength * 0.8; // Effective edge length
        return (chordLength * chordLength) / (8 * sidecutDepth) + sidecutDepth / 2;
    }

    /**
     * Validate equipment against FIS rules
     */
    validateEquipment(discipline, skiLength, waistWidth) {
        const specs = this.getSkiSpecs(discipline);
        
        const validation = {
            valid: true,
            errors: []
        };

        // Check ski length
        if (skiLength < specs.minLength) {
            validation.valid = false;
            validation.errors.push(`Ski too short: ${skiLength}m < ${specs.minLength}m minimum`);
        }
        
        if (skiLength > specs.maxLength) {
            validation.valid = false;
            validation.errors.push(`Ski too long: ${skiLength}m > ${specs.maxLength}m maximum`);
        }

        // Check waist width
        if (waistWidth < specs.waistWidth) {
            validation.valid = false;
            validation.errors.push(`Waist too narrow: ${waistWidth}m < ${specs.waistWidth}m minimum`);
        }

        return validation;
    }

    /**
     * Generate equipment configuration for a discipline
     */
    generateEquipmentConfig(discipline, skierHeight = 1.75, skill = "expert") {
        const skiSpecs = this.getSkiSpecs(discipline);
        const poleSpecs = this.getPoleSpecs(discipline);
        
        const skiLength = this.calculateOptimalSkiLength(skierHeight, discipline, skill);
        const sidecutRadius = this.calculateSidecutRadius(
            skiSpecs.tipWidth,
            skiSpecs.waistWidth, 
            skiSpecs.tailWidth,
            skiLength
        );

        return {
            discipline: discipline,
            skis: {
                length: skiLength,
                waistWidth: skiSpecs.waistWidth,
                tipWidth: skiSpecs.tipWidth,
                tailWidth: skiSpecs.tailWidth,
                sidecutRadius: sidecutRadius,
                thickness: skiSpecs.thickness,
                fisCompliant: this.validateEquipment(discipline, skiLength, skiSpecs.waistWidth).valid
            },
            poles: {
                length: poleSpecs.length,
                bendAngle: poleSpecs.bendAngle,
                basketSize: poleSpecs.basketSize,
                hasGrip: poleSpecs.grip
            },
            clothing: this.clothingSpecs.racesuit
        };
    }
}

/**
 * Aerodynamic Drag Model based on Elfmark & Bardal (2018)
 * "An Empirical Model of Aerodynamic Drag in Alpine Skiing"
 */
class ElfmarkBardalDragModel {
    constructor() {
        // Reference values from the research
        this.referenceCD = 0.725;      // Drag coefficient in reference position
        this.referenceCDA = 0.412;     // Drag area in reference position (m²)
        this.referenceArea = this.referenceCDA / this.referenceCD;
        
        // Body position angles (degrees) - reference position
        this.referencePosition = {
            knee: 150,    // 150° knee angle
            hip: 160,     // 160° hip angle  
            arm: 90,      // 90° arm angle (arms to sides)
            elbow: 180    // 180° elbow angle (straight)
        };

        // Regression coefficients from the paper
        this.hipKneeCoeffs = {
            // Split model: different slopes for hip angles above/below 90°
            highHip: { // Hip >= 90°
                intercept: 100,
                kneeSlope: -0.25,
                hipSlope: -0.15
            },
            lowHip: { // Hip < 90°
                intercept: 120,
                kneeSlope: -0.35,
                hipSlope: -0.25
            }
        };

        this.armCoeffs = {
            slope: 0.08,      // % change per degree
            intercept: 0
        };

        this.elbowCoeffs = {
            slope: 0.12,      // % change per degree  
            intercept: 0
        };
    }

    /**
     * Calculate drag area (CDA) based on body position
     * @param {Object} position - Body angles in degrees
     * @returns {number} Drag area in m²
     */
    calculateDragArea(position) {
        const knee = position.knee || this.referencePosition.knee;
        const hip = position.hip || this.referencePosition.hip;
        const arm = position.arm || this.referencePosition.arm;
        const elbow = position.elbow || this.referencePosition.elbow;

        // Hip-knee contribution (primary factor)
        let hipKneePercent;
        if (hip >= 90) {
            hipKneePercent = this.hipKneeCoeffs.highHip.intercept +
                           this.hipKneeCoeffs.highHip.kneeSlope * (knee - this.referencePosition.knee) +
                           this.hipKneeCoeffs.highHip.hipSlope * (hip - this.referencePosition.hip);
        } else {
            hipKneePercent = this.hipKneeCoeffs.lowHip.intercept +
                           this.hipKneeCoeffs.lowHip.kneeSlope * (knee - this.referencePosition.knee) +
                           this.hipKneeCoeffs.lowHip.hipSlope * (hip - this.referencePosition.hip);
        }

        // Arm contribution (independent)
        const armPercent = this.armCoeffs.slope * (arm - this.referencePosition.arm);
        
        // Elbow contribution (independent)  
        const elbowPercent = this.elbowCoeffs.slope * (elbow - this.referencePosition.elbow);

        // Combine contributions (additive model from paper)
        const totalPercent = hipKneePercent + armPercent + elbowPercent;
        
        // Convert percentage to actual CDA value
        return this.referenceCDA * (totalPercent / 100);
    }

    /**
     * Calculate drag force based on velocity and body position
     * @param {number} velocity - Speed in m/s
     * @param {Object} position - Body angles
     * @param {number} airDensity - Air density (kg/m³), default 1.225
     * @returns {number} Drag force in Newtons
     */
    calculateDragForce(velocity, position, airDensity = 1.225) {
        const dragArea = this.calculateDragArea(position);
        return 0.5 * airDensity * velocity * velocity * dragArea;
    }

    /**
     * Get optimal body position for minimum drag
     * @returns {Object} Optimal body angles
     */
    getOptimalPosition() {
        // From research: lowest position (hockey position) has minimum drag
        return {
            knee: 90,     // Maximum flexion
            hip: 70,      // Low hip angle
            arm: 0,       // Arms along torso
            elbow: 90     // Elbows forward for aerodynamics
        };
    }

    /**
     * Calculate position from skiing state
     * @param {Object} skiingState - Current skiing parameters
     * @returns {Object} Body position angles
     */
    calculatePositionFromState(skiingState) {
        const speed = skiingState.speed || 0;
        const tuck = skiingState.tuck || false;
        const turning = skiingState.turning || false;
        const edgeAngle = Math.abs(skiingState.edgeAngle || 0);

        let position = { ...this.referencePosition };

        // Speed-based tuck position
        if (tuck || speed > 60) { // High speed tuck
            position.knee = 90 + (speed - 60) * -0.5; // Lower with speed
            position.hip = 80 + (speed - 60) * -0.3;
            position.arm = 10; // Arms more forward
            position.elbow = 120; // Elbows bent forward
        } else if (speed > 30) { // Moderate tuck
            position.knee = 130 - (speed - 30) * 0.8;
            position.hip = 140 - (speed - 30) * 0.6;
            position.arm = 60 - (speed - 30) * 1.0;
            position.elbow = 160 - (speed - 30) * 0.8;
        }

        // Turning adjustments
        if (turning) {
            position.knee += edgeAngle * 10; // More upright in turns
            position.hip += edgeAngle * 8;
            position.arm += edgeAngle * 15; // Arms out for balance
        }

        // Clamp values to realistic ranges
        position.knee = Math.max(70, Math.min(180, position.knee));
        position.hip = Math.max(60, Math.min(180, position.hip));
        position.arm = Math.max(-10, Math.min(90, position.arm));
        position.elbow = Math.max(90, Math.min(180, position.elbow));

        return position;
    }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { FISEquipment, ElfmarkBardalDragModel };
}
