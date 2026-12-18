import { GoogleGenAI } from "@google/genai";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import 'dotenv/config';
import { parseDesignBible as parseSharedDesignBible } from "./generate_data.mjs";

// ==========================================
// 1. CONFIGURATION
// ==========================================

const API_KEY = process.env.GEMINI_API_KEY;
const MODEL_ID = process.env.GEMINI_IMAGE_MODEL || "gemini-2.5-flash-image";
const INPUT_FILE = "MTG INTO THE MATRIX.txt";
const OVERRIDE_FILE = "artOverrides.json";
const OUTPUT_DIR = "public/cards";

let artOverrides = {};
if (fs.existsSync(OVERRIDE_FILE)) {
  try {
    const rawData = fs.readFileSync(OVERRIDE_FILE, 'utf8');
    const parsedData = JSON.parse(rawData);
    if (Array.isArray(parsedData)) {
      parsedData.forEach(item => { if (item.id) artOverrides[item.id] = item; });
    } else if (parsedData.id) {
      artOverrides[parsedData.id] = parsedData;
    }
    console.log(`   📂 Loaded ${Object.keys(artOverrides).length} art overrides.`);
  } catch (e) {
    console.error("   ⚠️ Failed to parse artOverrides.json:", e.message);
  }
}

// ==========================================
// 2. CLASS DEFINITION
// ==========================================

class Card {
  constructor(parsed = {}) {
    this.id = parsed.id || "";
    this.name = parsed.name || "";
    this.cost = parsed.cost || "";
    this.type = parsed.type || "";
    this.text = Array.isArray(parsed.text) ? [...parsed.text] : [];
    this.flavor = parsed.flavor || "";
    this.isBackFace = Boolean(parsed.isBackFace);
    this.hasBackFace = Boolean(parsed.hasBackFace);
    this.colorIndicator = parsed.colorIndicator || null;
  }

  // --- 1. KEYWORD PARSING ---
  getVisualKeywords(isRealWorld = false) {
    const fullText = this.text.join(" ").toLowerCase();
    const typeLower = this.type.toLowerCase();
    let cues = [];

    const isHuman = typeLower.includes("human") && !typeLower.includes("vehicle");
    if (fullText.includes("flying")) {
      if (isRealWorld && isHuman) {
        cues.push("Subject is piloting or rappelling from elevated industrial catwalks/rigging (humans in the Real World CANNOT levitate or fly like superheroes).");
      } else {
        cues.push("Subject is AIRBORNE / FLYING.");
      }
    }
    if (fullText.includes("haste")) cues.push("Use dynamic motion and kinetic energy to convey high speed.");
    if (fullText.includes("deathtouch")) cues.push(isRealWorld ? "Lethal precision and dangerous industrial/tactical menace." : "Subject's attacks trail subtle green code distortion.");
    if (fullText.includes("trample")) cues.push("Subject looks powerful and imposing, crashing through obstacles.");
    if (fullText.includes("vigilance")) cues.push("Subject is alert and braced in a disciplined defensive stance.");
    if (fullText.includes("stealth") || fullText.includes("hexproof") || fullText.includes("shroud")) cues.push("Subject is partially obscured by deep shadows.");
    if (fullText.includes("flash") && !isRealWorld) cues.push("Subject is materializing swiftly into the scene from green code distortion.");
    if (fullText.includes("fight")) cues.push("Action shot: mid-combat physical impact.");
    if (fullText.includes("crew")) cues.push("Show scale clearly relative to human crew or surroundings.");

    return cues.join(" ");
  }

  // --- 2. LIGHTING ENGINE ---
  getLighting(world = null) {
    const c = this.getSubjectColor();
    const isRealWorld = world && (world.setting.includes("Real World") || world.setting.includes("Zion") || world.setting.includes("Hovercraft") || world.setting.includes("Machine") || world.setting.includes("Power Plant") || world.setting.includes("Nebuchadnezzar"));

    // Real World gets industrial/gritty lighting, never Construct white
    if (isRealWorld) {
      if (c.includes("Red")) return "Lighting: Emergency red lighting, sparks, industrial glow.";
      if (c.includes("Green")) return "Lighting: Dim green ambient glow, industrial fluorescent.";
      return "Lighting: Low industrial lighting, shadows, rust-colored ambient glow.";
    }

    // Matrix simulation lighting - avoid mentioning objects, focus on light quality
    if (c.includes("White")) return "Lighting: Bright, harsh overhead lights, clinical white exposure.";
    if (c.includes("Blue")) return "Lighting: Cool blue ambient glow, neon signage reflections, rain-slicked surfaces.";
    if (c.includes("Black")) return "Lighting: Low-key Noir, heavy shadows, streetlamp pools of light.";
    if (c.includes("Red")) return "Lighting: Dynamic, high-contrast, sparks flying, muzzle flashes, emergency sirens.";
    if (c.includes("Green")) return "Lighting: Green-tinted ambient light, fluorescent flicker, digital code overlay in shadows.";
    return "Lighting: Cinematic, high contrast.";
  }

  // --- 3. TYPE FRAMING ---
  getFramingInstruction() {
    const t = this.type.toLowerCase();
    if (t.includes("land")) return "Framing: PANORAMIC LANDSCAPE / WIDE SHOT. Focus on the environment.";
    if (t.includes("vehicle")) return "Framing: DYNAMIC VEHICLE ACTION SHOT. Low angle or chasing perspective.";
    if (t.includes("artifact")) return "Framing: MACRO SHOT / OBJECT STUDY. Focus on the texture and machinery.";
    if (t.includes("instant") || t.includes("sorcery")) return "Framing: ABSTRACT or SYMBOLIC or DYNAMIC. If this is a specific reference, use it. Otherwise, show how this effect would be used.";
    if (t.includes("saga") || t.includes("enchantment")) return "Framing: ABSTRACT or SYMBOLIC. Can include floating code or 'glitch' overlays.";
    if (t.includes("planeswalker")) return "Framing: HEROIC PORTRAIT. Low angle, looking up at the powerful subject.";
    return "";
  }

  getSubjectColor() {
    const colorSet = new Set();
    const cost = this.cost || "";
    const symbols = cost.match(/\{[^{}]+\}/g) || [];
    for (const sym of symbols) {
      const inner = sym.slice(1, -1).toUpperCase();
      if (inner.includes("W")) colorSet.add("Golden White");
      if (inner.includes("U")) colorSet.add("Electric Blue");
      if (inner.includes("B")) colorSet.add("Dark Purple/Black");
      if (inner.includes("R")) colorSet.add("Fiery Red");
      if (inner.includes("G")) colorSet.add("Neon Green");
    }

    const indicator = (this.colorIndicator || "").toLowerCase();
    if (indicator.includes("w")) colorSet.add("Golden White");
    if (indicator.includes("u")) colorSet.add("Electric Blue");
    if (indicator.includes("b")) colorSet.add("Dark Purple/Black");
    if (indicator.includes("r")) colorSet.add("Fiery Red");
    if (indicator.includes("g")) colorSet.add("Neon Green");

    if (colorSet.size === 0) {
      if (this.type.toLowerCase().includes("land")) return "Environmental Colors";
      return "Steel Grey and Chrome";
    }
    return Array.from(colorSet).join(" and ");
  }

  hasDigitalKeyword() {
    // Match "Digital" as a keyword ability, allowing:
    // - Start of line or after comma: (?:^|,\s*)
    // - The word "Digital" (case insensitive)
    // - Followed by: comma, end of line, or reminder text in parentheses
    const strictDigitalRegex = /(?:^|,\s*)[Dd]igital(?:\s*,|\s*\(|\s*$)/i;
    return this.text.some(line => strictDigitalRegex.test(line));
  }

  getCharacterDiversity() {
    const typeLower = this.type.toLowerCase();
    const nameLower = this.name.toLowerCase();

    if (!typeLower.includes("creature")) return "";
    // Exclude non-humanoid types from diversity generation
    if (typeLower.includes("robot") || typeLower.includes("construct") || typeLower.includes("sentinel")) return "";
    if (!typeLower.includes("human") && !typeLower.includes("scout") && !typeLower.includes("soldier") && !typeLower.includes("pilot") && !typeLower.includes("citizen") && !typeLower.includes("artificer") && !typeLower.includes("advisor")) return "";
    if (typeLower.includes("legendary")) return "";

    const knownCharacters = ["neo", "morpheus", "trinity", "smith", "oracle", "seraph", "niobe", "ghost", "merovingian", "persephone", "keymaker", "architect"];
    if (knownCharacters.some(char => nameLower.includes(char))) {
      return "";
    }

    if (nameLower.includes("agent") || typeLower.includes("agent")) {
      return "Appearance: Uniform Male Agent, caucasian, identical suit and sunglasses.";
    }

    // Deterministic hash on card ID (shared across DFC front/back faces)
    // so double-faced humans preserve the same gender and ethnicity across transforms.
    const uniqueString = this.id;
    let hash = 0;
    for (let i = 0; i < uniqueString.length; i++) {
      hash = uniqueString.charCodeAt(i) + ((hash << 5) - hash);
    }
    const seed = Math.abs(hash);

    const genders = ["Male", "Female"];
    const ethnicities = [
      "African descent", "Asian descent", "Caucasian", "Latino/Hispanic descent",
      "Middle Eastern descent", "South Asian descent", "Mixed heritage"
    ];

    const randomGender = genders[seed % genders.length];
    const randomEthnicity = ethnicities[(seed * 3) % ethnicities.length];

    return `Character Appearance: ${randomGender}, ${randomEthnicity}. Keep consistent facial features and identity across both faces if double-faced.`;
  }

  // --- 4. VEHICLE LOGIC (New in V34) ---
  getVehicleVisuals() {
    const typeLower = this.type.toLowerCase();
    const nameLower = this.name.toLowerCase();

    if (!typeLower.includes("vehicle")) return "";

    // A. MATRIX MOTORCYCLES / 1999 VEHICLES (check before generic legendary hovercraft rule)
    if (nameLower.includes("ducati") || nameLower.includes("bike") || nameLower.includes("motorcycle")) {
      return "VEHICLE APPEARANCE: Glossy late-1990s Ducati 996 Italian sportbike (sleek dark green/black bodywork, chrome exhaust, realistic wheeled street motorcycle—NOT rusted, NO hover pads).";
    }

    // B. LEGENDARY REAL WORLD HOVERCRAFTS (Strict Movie Accuracy)
    if (typeLower.includes("legendary")) {
      return "VEHICLE APPEARANCE: This is a LEGENDARY Real World Matrix hovercraft. Strictly match its movie silhouette (elongated industrial fuselage studded with circular glowing blue electrostatic hover-pads, dark weathered steel, cables—NO walker legs, NO Warhammer dropship bricks, NO space marines).";
    }

    // B. GENERIC VEHICLES (Category Detection)
    if (nameLower.includes("hovercraft") || nameLower.includes("ship")) {
      return "VEHICLE APPEARANCE: Real World Hovercraft. Industrial, rusted steel hull, lightning rod antennas, glowing blue magnetic hover-pads. NOT a spaceship.";
    }
    if (nameLower.includes("apu") || nameLower.includes("walker") || nameLower.includes("suit")) {
      return "VEHICLE APPEARANCE: APU (Armored Personnel Unit). A bipedal hydraulic mech suit with open cockpit, heavy machine guns on arms, and exposed ammunition belts. Gritty industrial aesthetic.";
    }
    if (nameLower.includes("truck") || nameLower.includes("semi")) {
      return "VEHICLE APPEARANCE: Heavy Semi-Truck (1999 aesthetic). Chrome grille, boxy design, highway setting.";
    }
    if (nameLower.includes("helicopter") || nameLower.includes("chopper")) {
      return "VEHICLE APPEARANCE: Bell 212 Helicopter or similar 1990s model. Black tactical paint, side-mounted minigun.";
    }
    if (nameLower.includes("car") || nameLower.includes("sedan") || nameLower.includes("police")) {
      return "VEHICLE APPEARANCE: 1990s Black Sedan or Police Cruiser. Boxy, realistic, glossy finish.";
    }
    if (nameLower.includes("bike") || nameLower.includes("motorcycle")) {
      return "VEHICLE APPEARANCE: Ducati 996 or generic sportbike. Sleek, fast, black or dark green.";
    }

    // Default Fallback
    return "VEHICLE APPEARANCE: Industrial Machine or 1990s Vehicle. Consistent with The Matrix universe technology.";
  }

  getRobotVisuals() {
    const typeLower = this.type.toLowerCase();
    const nameLower = this.name.toLowerCase();

    // If it's a vehicle, defer to getVehicleVisuals
    if (typeLower.includes("vehicle")) return this.getVehicleVisuals();

    if (typeLower.includes("plant")) {
      return "PLANT CREATURE APPEARANCE: Must clearly depict organic botanical vines, roots, moss, or bioluminescent hydroponic flora—NOT a standalone human without dominant plant anatomy.";
    }

    const isMachine = typeLower.includes("artifact creature") || typeLower.includes("robot") || typeLower.includes("construct") || typeLower.includes("thopter") || typeLower.includes("juggernaut") || typeLower.includes("horror");

    if (!isMachine) return "";

    if (nameLower.includes("sentinel") || nameLower.includes("squid") || nameLower.includes("swarm")) {
      return "ROBOT APPEARANCE: Movie-Accurate Matrix Sentinel. A floating machine with a central black-metallic sensory pod (multiple glowing red eyes) and trailing articulated metallic tentacles. STRICTLY NO humanoid legs, arms, torso, or skull head.";
    }

    return "ROBOT APPEARANCE: STRICTLY NON-HUMANOID Matrix machine. Industrial, insectoid, arachnid, or cephalopod machinery with rusted dark metal, heavy cables, hydraulics, and glowing red sensor eyes. NEVER depict a human-shaped android, Terminator, Ultron, Iron Man, or bipedal armored mech.";
  }

  getCompositionType(isRealWorld = false) {
    if (!this.type.toLowerCase().includes("creature")) return "";

    const typeLower = this.type.toLowerCase();
    const isRobot = typeLower.includes("robot") || typeLower.includes("construct");

    // Deterministic roll from card ID so prompt inspection and regeneration are reproducible
    let hash = 0;
    for (let i = 0; i < this.id.length; i++) {
      hash = this.id.charCodeAt(i) + ((hash << 5) - hash);
    }
    const roll = Math.abs(hash) % 100;

    // Robots get machine-appropriate compositions (no coats, no martial arts)
    if (isRobot) {
      if (roll < 25) {
        return "COMPOSITION: MENACING APPROACH. The machine advancing toward the viewer, tentacles/claws extended, red sensor eyes glowing.";
      } else if (roll < 50) {
        return "COMPOSITION: SWARM FORMATION. Multiple units in coordinated pattern, emphasizing their mechanical precision and numbers.";
      } else if (roll < 75) {
        return "COMPOSITION: MECHANICAL DETAIL. Close-up on hydraulic limbs, sensors, or industrial weapon assemblies.";
      } else {
        return "COMPOSITION: HUNTING/SEARCHING. The machine scanning a dim environment, sensor pod rotating, searching for targets.";
      }
    }

    // Humanoid creatures get varied compositions
    if (roll < 35) {
      return "COMPOSITION: Use the context of the card to determine a natural, grounded cinematic composition.";
    } else if (roll < 45) {
      return isRealWorld
        ? "COMPOSITION: DYNAMIC ACTION. High kinetic energy in gritty Real World combat—bracing a weapon, diving behind rusted cover, or holding a barricade."
        : "COMPOSITION: DYNAMIC ACTION. High kinetic energy. Mid-air martial arts strike, dodging bullets, or diving across a rooftop.";
    } else if (roll < 55) {
      return isRealWorld
        ? "COMPOSITION: HEROIC STANCE. The subject stands resolute and grounded in worn Zion fatigues/knitwear amid industrial architecture."
        : "COMPOSITION: HEROIC STANCE. The subject stands tall, centered, composed. Long Matrix coat catching the wind.";
    } else if (roll < 65) {
      return "COMPOSITION: INTENSE CLOSE-UP. Focus on the face, expression, and character details with shallow depth of field.";
    } else if (roll < 80) {
      return "COMPOSITION: IMPOSING LOW ANGLE. Camera looks up at the subject, creating strong silhouette and dramatic shadows.";
    } else if (roll < 90) {
      return "COMPOSITION: ENVIRONMENTAL WIDE SHOT. The subject is anchored within a massive, atmospheric Matrix or Zion setting.";
    } else {
      return "COMPOSITION: STEALTH / TENSION. The subject takes cover behind a pillar or moves quietly through shadows.";
    }
  }

  getWorldContext() {
    const nameLower = this.name.toLowerCase();
    const typeLower = this.type.toLowerCase();
    const textLower = this.text.join(" ").toLowerCase();
    const flavorLower = this.flavor.toLowerCase();
    const combinedText = nameLower + " " + textLower + " " + flavorLower;

    // Avoid mentioning "CRT monitors" or "hovercrafts/walkers" globally so they
    // don't randomly photobomb unrelated outdoor scenes.
    const TECH_1999 = "TECHNOLOGY LEVEL: Grounded Late-1990s Contemporary (1999). Standard 1990s wheeled cars and architecture ONLY. NO hovercars, NO spaceships, NO futuristic armor, NO cyberpunk neon billboards, NO random CRT monitors outdoors.";
    const TECH_SCIFI = "TECHNOLOGY LEVEL: Gritty Post-Apocalyptic Real World (The Matrix trilogy). Salvaged rusted metal, heavy industrial cables, utilitarian knitwear/canvas fatigues. NO flying cars, NO Star Wars AT-AT/AT-ST walkers, NO Fallout/Halo/Warhammer closed power armor, NO superhero laser/magic beams, NO Matrix sunglasses or black leather trenchcoats.";
    const TECH_SURREAL = "TECHNOLOGY LEVEL: Matrix Digital Simulation. Subtle cascading green code and clean architectural glitch distortions—NO readable gibberish English words or neon cyberpunk signs.";

    // === CREATURE LOGIC ===
    if (typeLower.includes("creature")) {
      if (this.hasDigitalKeyword()) {
        if (combinedText.includes("kung fu") || combinedText.includes("monk") || combinedText.includes("dojo")) {
          return { setting: "A Japanese Dojo Simulation. Features: Rice paper walls, wooden floors.", tone: "Warm Wood, Clean Light, Golden Hues", tech: "Traditional / Minimal" };
        }
        if (nameLower.includes("construct") || nameLower.includes("loading") || nameLower.includes("white")) {
          return { setting: "The Construct Loading Program. Features: Infinite white void, racks of guns.", tone: "Stark Infinite White Void", tech: "Clean Digital" };
        }
        if (nameLower.includes("agent") || typeLower.includes("agent") || combinedText.includes("security")) {
          return { setting: "Government/Corporate Building. Sterile Office Lobby or Concrete Interrogation Room.", tone: "Sterile, Green-tinted Fluorescent", tech: TECH_1999 };
        }
        if (combinedText.includes("club") || combinedText.includes("chateau") || combinedText.includes("french")) {
          return { setting: "The Merovingian's Territory. Club Hel (Industrial fetish club) or The Chateau (Grand staircase).", tone: "Rich Reds, Deep Shadows, Decadent Gold", tech: TECH_1999 };
        }
        if (combinedText.includes("subway") || combinedText.includes("train") || combinedText.includes("station")) {
          return { setting: "Matrix Subway Station. Features: White tiled walls, graffiti, concrete platforms.", tone: "Dirty White, Greenish Florescent, Grimy", tech: TECH_1999 };
        }
        return {
          setting: "The Matrix City (1999 Aesthetic). Skyscraper rooftop, busy city street, or alleyway.",
          tone: "Slightly Desaturated, High Contrast, Green Tint",
          tech: TECH_1999
        };
      } else {
        if (nameLower.includes("machine city") || nameLower.includes("01")) {
          return { setting: "The Machine City (01). Features: Endless black towers, red lightning storms, swarms of sentinels.", tone: "Oppressive Black metal and Glowing Orange Sky", tech: TECH_SCIFI };
        }
        if (nameLower.includes("zion") || textLower.includes("citizen") || nameLower.includes("dock") || nameLower.includes("temple")) {
          return {
            setting: "Zion (The Last City). Choose: The Dock (Cavernous), The Temple (Cave), or Engineering (Industrial).",
            tone: "Warm Earthy Tones, Incandescent lighting, Sweat, Metal, Stone",
            tech: TECH_SCIFI
          };
        }
        if (combinedText.includes("pod") || combinedText.includes("farm") || combinedText.includes("harvest")) {
          return { setting: "The Power Plant / Fetus Fields. Endless towers of pink glowing pods.", tone: "Bioluminescent Pink, Dark Machinery, Slime", tech: TECH_SCIFI };
        }
        if (combinedText.includes("ship") || combinedText.includes("hovercraft") || combinedText.includes("operator")) {
          return { setting: "Hovercraft Interior (Nebuchadnezzar class). Cramped corridors, hanging cables, screens.", tone: "Cold Blue LEDs, Rusted Metal, Dim Lighting", tech: TECH_SCIFI };
        }
        return {
          setting: "The Real World Wasteland. Scorched sky, lightning, shattered ruins, or sewer tunnels.",
          tone: "Cold Blues, Dark Greys, Rusted Metal, Stormy",
          tech: TECH_SCIFI
        };
      }
    }

    if (combinedText.includes("code") || combinedText.includes("virtual") || combinedText.includes("download") || combinedText.includes("blue screen")) {
      return { setting: "Abstract Visualization of Data. Features: Cascading Green Code, glitches.", tone: "Surreal, Neon Green, Black Background", tech: TECH_SURREAL };
    }
    // VEHICLE CONTEXT
    if (typeLower.includes("vehicle") || combinedText.includes("emp") || combinedText.includes("scrap")) {
      if (nameLower.includes("police") || nameLower.includes("sedan") || nameLower.includes("truck") || nameLower.includes("helicopter") || nameLower.includes("ducati")) {
        return { setting: "The Matrix City Streets or Rooftops.", tone: "Slightly Desaturated, High Contrast, Green Tint", tech: TECH_1999 };
      }
      return { setting: "The Real World Sewers or Surface. Hovercrafts, sparks flying.", tone: "Cold Blue, Rust, Industrial", tech: TECH_SCIFI };
    }
    if (typeLower.includes("land")) {
      if (nameLower.includes("simulated") || nameLower.includes("skyline")) return { setting: "Matrix Cityscape Skyline", tone: "Simulated Daylight, Green Tint", tech: TECH_1999 };
      if (nameLower.includes("zion") || nameLower.includes("living")) return { setting: "Zion (Dock or Living Quarters)", tone: "Warm Incandescent, Stone", tech: TECH_SCIFI };
      if (nameLower.includes("machine") || nameLower.includes("01")) return { setting: "01 The Machine City", tone: "Black and Orange", tech: TECH_SCIFI };
      return { setting: "The Real World Surface (Ruins)", tone: "Dark, Stormy, Scorched", tech: TECH_SCIFI };
    }

    return { setting: "The Matrix Universe (General)", tone: "Cinematic Sci-Fi Noir", tech: "1999 Aesthetic" };
  }

  getArtStyle(world = null) {
    const resolvedWorld = world || this.getWorldContext();
    const typeLower = this.type.toLowerCase();

    // Consistent painterly MTG oil style without artist names (naming real artists
    // causes forged corner signatures and clashing comic/watercolor styles).
    if (typeLower.includes("instant") || typeLower.includes("sorcery") || typeLower.includes("enchantment")) {
      return "Cinematic Painterly Oil Illustration in modern Magic: The Gathering house style. Rich brushwork, cohesive realistic rendering, dramatic lighting. NO comic-book outlines, NO watercolor sketch aesthetic, NO artist signatures.";
    }
    if (resolvedWorld.setting.includes("Real World") || resolvedWorld.setting.includes("Zion") || resolvedWorld.setting.includes("Machine") || resolvedWorld.setting.includes("Hovercraft") || resolvedWorld.setting.includes("Power Plant")) {
      return "Gritty Impasto Oil Painting in modern Magic: The Gathering house style. Heavy painterly texture, rust, sweat, weathered metal, grounded cinema realism. NO comic-book cel shading, NO artist signatures.";
    }
    return "Sleek Cinematic Oil Painting in modern Magic: The Gathering house style. Sharp atmospheric realism, rich shadows, moody 1999 film cinematography. NO comic-book outlines, NO artist signatures.";
  }

  isRealWorldSetting(world) {
    if (!world?.setting) return false;
    const s = world.setting;
    return s.includes("Real World") || s.includes("Zion") || s.includes("Machine") || s.includes("Hovercraft") || s.includes("Power Plant") || s.includes("Nebuchadnezzar") || s.includes("Pod Field");
  }

  getOverride() {
    const faceId = this.isBackFace ? `${this.id}b` : (this.hasBackFace ? `${this.id}a` : this.id);
    return artOverrides[faceId] || artOverrides[this.id] || null;
  }

  generatePrompt() {
    const override = this.getOverride();
    let world = { ...this.getWorldContext() };
    if (override?.setting) {
      world.setting = override.setting;
    }

    const isRealWorld = this.isRealWorldSetting(world);
    const subjectColor = this.getSubjectColor();
    let artStyle = this.getArtStyle(world);
    let diversity = this.getCharacterDiversity();
    let composition = this.getCompositionType(isRealWorld);

    // UPDATED: Now fetches Vehicle/Robot/Plant Visuals if applicable
    const robotVisuals = this.getRobotVisuals();

    // NEW V33 FEATURES (computed AFTER override.setting is applied)
    let lighting = this.getLighting(world);
    const visualKeywords = this.getVisualKeywords(isRealWorld);
    const framingInstruction = this.getFramingInstruction();
    if (framingInstruction) {
      composition = framingInstruction;
    }

    let likenessInstruction = "";
    const characterDesc = override?.character?.replace(/\.+$/, '');  // Remove trailing periods
    if (this.type.toLowerCase().includes("legendary")) {
      if (characterDesc) {
        likenessInstruction = `LEGENDARY CHARACTER. SPECIFIC APPEARANCE: ${characterDesc}. Depict this specific character accurately.`;
      } else {
        likenessInstruction = "LEGENDARY character/subject. Must strictly resemble the specific character or vehicle from The Matrix trilogy.";
      }
    } else if (characterDesc) {
      likenessInstruction = `SPECIFIC CHARACTER APPEARANCE: ${characterDesc}.`;
    } else if (this.type.toLowerCase().includes("creature")) {
      likenessInstruction = "Generic original character. Do NOT resemble any specific actor from The Matrix films.";
    } else {
      likenessInstruction = "Use grounded, cinematic storytelling with diverse character representation.";
    }

    let sunglassesConstraint = "";
    if (isRealWorld) {
      sunglassesConstraint = "NO SUNGLASSES and NO black Matrix leather trenchcoats. Real World/Zion characters wear worn knit sweaters, canvas, leather harnesses, or dark utilitarian fatigues.";
    } else {
      sunglassesConstraint = "1999 Matrix attire (tailored suits, dark trenchcoats, or everyday 1990s clothing). Sunglasses optional depending on character role.";
    }

    let visualContext = this.flavor.length > 0 ? this.flavor : this.text.join(" ");

    let subjectDescription = `Color accents: ${subjectColor}. ${likenessInstruction} ${diversity}`.trim();
    let weaponry = isRealWorld
      ? "WEAPONS (if armed): Grounded industrial lightning rifles, conventional firearms, or hand-to-hand combat. NO fantasy/medieval weapons, NO glowing sci-fi plasma guns, NO superhero bare-hand magic beams."
      : "WEAPONS (if armed): Realistic 1999 ballistic firearms or martial arts only. NO fantasy weapons, NO sci-fi plasma guns, NO bare-hand superhero energy beams.";

    if (override) {
      if (override.subject) {
        subjectDescription = characterDesc
          ? `${override.subject} ${likenessInstruction}`.trim()
          : override.subject;
      }
      if (override.composition) composition = "COMPOSITION: " + override.composition;
      if (override.artStyle) artStyle = override.artStyle;
      if (override.lighting) lighting = override.lighting;
      if (override.sunglasses === false) sunglassesConstraint = "NO SUNGLASSES for this character.";
      if (override.sunglasses === true) sunglassesConstraint = "SUNGLASSES MANDATORY for this character.";
      if (override.weaponry === false) weaponry = "";
    }

    const descriptiveText = visualContext
      .replace(/\{[^}]+\}/g, "")
      .replace(/\b(digital|jack-in|eject|champion|delve|scry|ward)\b/gi, "")
      .replace(/\(Color Indicator: .*?\)/gi, "")
      .replace(/\\/g, "")
      .replace(/---.*?---/g, "")
      .replace(/===.*?===/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .substring(0, 600);

    // Build constraints array, filtering out empty entries
    const constraints = [
      world.tech,
      weaponry,
      robotVisuals,
      sunglassesConstraint,
      "STRICT QUALITY GUARDRAILS: Full-bleed edge-to-edge painting. ZERO text, ZERO artist signatures or watermarks, ZERO borders/picture frames, ZERO real-world brand logos, ZERO readable neon/billboard/HUD text, ZERO comic-book split panels. Clean 5-fingered human anatomy."
    ].filter(c => c && c.trim());

    // Build the numbered constraints section
    const constraintsText = constraints
      .map((c, i) => `${i + 1}. ${c.replace(/^\d+\.\s*/, '')}`)  // Remove any existing numbers, add fresh ones
      .join("\n      ");

    // Build subject details, filtering empty entries
    const subjectDetails = [subjectDescription, visualKeywords]
      .filter(s => s && s.trim())
      .map(s => `- ${s}`)
      .join("\n      ");

    return `
      Generate an image for a Magic: The Gathering card.

      CRITICAL: NO TEXT IN IMAGE. No card title, mana symbols, or text boxes. Illustration only.
      If the card name and flavor text are indicative of a specific scene from the movies, depict that scene.

      === CARD INFO ===
      Name: "${this.name}"
      Type: ${this.type}
      Universe: The Matrix (1999 film trilogy)

      === VISUAL CONSTRAINTS ===
      ${constraintsText}

      === SETTING ===
      Location: ${world.setting}
      ${lighting}
      Color Palette: ${world.tone}

      === COMPOSITION ===
      ${composition}

      === SUBJECT ===
      ${subjectDetails}

      === MOOD/ACTION ===
      ${descriptiveText || "Dramatic scene fitting the card name and type."}

      === STYLE ===
      ${artStyle}
      Dramatic lighting. Strong composition. Aspect ratio: 4:3.
    `.trim();
  }

  getFileName() {
    let safeName = this.name.replace(/[^a-z0-9]/gi, '_').toLowerCase();
    let safeId = this.id;

    if (this.isBackFace) {
      safeName += "_back";
      safeId += "b";
    } else if (this.hasBackFace) {
      safeName += "_front";
      safeId += "a";
    }

    return this.id ? `${safeId}_${safeName}.webp` : `${safeName}.webp`;
  }
}

// ==========================================
// 3. PARSING LOGIC
// ==========================================

function parseDesignBible(filePath) {
  const { cards } = parseSharedDesignBible(filePath);
  return cards.map(c => new Card(c));
}

// ==========================================
// 4. API INTERACTION
// ==========================================

// RETURNS: true if generated, false if skipped
async function generateArtForCard(aiClient, card, isDryRun, forceOverwrite) {
  const prompt = card.generatePrompt();
  const outputPath = path.join(OUTPUT_DIR, card.getFileName());

  if (!forceOverwrite && fs.existsSync(outputPath)) {
    // console.log(`[SKIP] ${card.getFileName()} already exists.`);
    return false; // Skipped
  }

  if (isDryRun) {
    console.log(`\n--- DRY RUN: ${card.name} (${card.isBackFace ? "BACK" : "FRONT"}) ---`);
    console.log(prompt);
    console.log("---------------------------------------------------------------");
    return false; // Dry run counts as "didn't hit API" for delay purposes usually, or you can return true if you want delay.
  }

  const world = card.getWorldContext();
  const isDigital = card.hasDigitalKeyword();

  console.log(`\n🎨 Generating: ${card.name} (${card.isBackFace ? "BACK" : "FRONT"})`);
  console.log(`   🔍 Digital: ${isDigital} -> ${isDigital ? "MATRIX" : "REAL WORLD"}`);
  console.log(`   🌍 Setting: ${world.setting}`);
  if (artOverrides[card.id]) {
    console.log(`   ⚡ Applying overrides for ${card.id}...`);
  }

  const startTime = Date.now();

  try {
    const response = await aiClient.models.generateContent({
      model: MODEL_ID,
      contents: [
        {
          role: 'user',
          parts: [{ text: prompt }]
        }
      ],
    });

    let imageBase64 = null;
    const candidate = response.candidates?.[0];
    if (candidate && candidate.content && candidate.content.parts) {
      for (const part of candidate.content.parts) {
        if (part.inlineData && part.inlineData.data) {
          imageBase64 = part.inlineData.data;
          break;
        }
      }
    }

    const endTime = Date.now();
    const duration = ((endTime - startTime) / 1000).toFixed(2);

    if (imageBase64) {
      const tmpRaw = path.join(os.tmpdir(), `itm_${Date.now()}_${card.getFileName()}.raw`);
      fs.writeFileSync(tmpRaw, imageBase64, 'base64');
      try {
        execFileSync('magick', [tmpRaw, '-resize', '800x600^', '-gravity', 'center', '-extent', '800x600', '-quality', '82', outputPath]);
      } catch {
        fs.copyFileSync(tmpRaw, outputPath);
      } finally {
        if (fs.existsSync(tmpRaw)) fs.unlinkSync(tmpRaw);
      }
      console.log(`   ✅ Saved 800x600 WebP to ${outputPath} (${duration}s)`);
      return true; // Success
    } else {
      console.error(`   ❌ Failed: No image data returned. (${duration}s)`);
      return true; // Still hit API
    }

  } catch (error) {
    const endTime = Date.now();
    const duration = ((endTime - startTime) / 1000).toFixed(2);
    console.error(`   ❌ API Error: ${error.message} (${duration}s)`);
    return true; // Still hit API
  }
}

// ==========================================
// 5. MAIN EXECUTION
// ==========================================

async function main() {
  if (!fs.existsSync(INPUT_FILE)) {
    console.error(`Error: Could not find ${INPUT_FILE}`);
    process.exit(1);
  }
  if (!fs.existsSync(OUTPUT_DIR)) fs.mkdirSync(OUTPUT_DIR);

  const args = process.argv.slice(2);
  const isDryRun = args.includes('--dryrun') || args.includes('-d');
  const isForce = args.includes('--force') || args.includes('-f');
  const isCleanup = args.includes('--cleanup') || args.includes('-c');

  let specificIds = null;
  const specificIndex = args.findIndex(arg => arg === '--specific' || arg === '-s');
  if (specificIndex !== -1 && args[specificIndex + 1]) {
    // Support comma-separated list of IDs, e.g., -s M03,M09,R116
    specificIds = args[specificIndex + 1]
      .replace(/[\[\]]/g, '')
      .split(',')
      .map(id => id.trim().toUpperCase());
  }

  const allCards = parseDesignBible(INPUT_FILE);

  if (isCleanup) {
    console.log("------------------------------------------");
    console.log("🧹  CLEANUP MODE INITIATED");
    console.log("------------------------------------------");
    const validFilenames = new Set([
      ...allCards.map(c => c.getFileName()),
      'plains.webp', 'island.webp', 'swamp.webp', 'mountain.webp', 'forest.webp'
    ]);
    const filesInDir = fs.readdirSync(OUTPUT_DIR);
    let deletedCount = 0;
    filesInDir.forEach(file => {
      if (file.endsWith(".png") || file.endsWith(".webp")) {
        if (!validFilenames.has(file)) {
          console.log(`   🗑️  Deleting orphan file: ${file}`);
          fs.unlinkSync(path.join(OUTPUT_DIR, file));
          deletedCount++;
        }
      }
    });
    console.log(`   ✅ Cleanup complete. Removed ${deletedCount} orphan files.`);
    return;
  }

  console.log("------------------------------------------");
  console.log(`   MATRIX SET ART GENERATOR (V36 - Clean Guardrails & WebP)`);
  if (isDryRun) console.log("   ⚠️  DRY RUN MODE ENABLED ⚠️");
  if (isForce) console.log("   🔥 FORCE MODE: OVERWRITING ALL FILES 🔥");
  if (specificIds) console.log(`   🎯 SPECIFIC MODE: Targeting Card ID(s) '${specificIds.join(", ")}'`);
  console.log("------------------------------------------");

  let cardsToProcess = [];

  if (specificIds) {
    cardsToProcess = allCards.filter(card => {
      const baseId = card.id.toUpperCase();
      const faceId = (card.isBackFace ? `${baseId}B` : (card.hasBackFace ? `${baseId}A` : baseId));
      return specificIds.includes(baseId) || specificIds.includes(faceId);
    });
    if (cardsToProcess.length === 0) {
      console.error(`❌ Error: No cards matching IDs '${specificIds.join(", ")}' found in ${INPUT_FILE}`);
      return;
    }
  } else {
    cardsToProcess = allCards;
  }

  console.log(`   Found ${allCards.length} total card faces.`);
  console.log(`   📝 Processing ${cardsToProcess.length} selected faces.`);

  if (!isDryRun && !API_KEY) {
    console.error("❌ Error: GEMINI_API_KEY is not set. Add it to .env or run with --dryrun.");
    process.exit(1);
  }

  const ai = isDryRun ? null : new GoogleGenAI({ apiKey: API_KEY });

  for (let i = 0; i < cardsToProcess.length; i++) {
    const forceThisCard = isForce || (specificIds !== null);

    // Capture return value
    const didGenerate = await generateArtForCard(ai, cardsToProcess[i], isDryRun, forceThisCard);

    // Only wait if we actually hit the API (and aren't in dry run mode)
    if (didGenerate && !isDryRun) {
      await new Promise(r => setTimeout(r, 100));
    }
  }
}

main();