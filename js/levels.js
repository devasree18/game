(function () {
  window.GhostTrain = window.GhostTrain || {};

  const TILE = 48;

  const EVIDENCE_DATA = [
    {
      id: 1,
      level: 1,
      title: '1924 Passenger Manifest',
      lockedTitle: 'Torn Passenger Ledger (The Silent Passenger)',
      hint: 'Hidden in the dark bottom-left luggage corner of Chapter 1. Walk quietly past the seats to claim it.',
      summary: 'A yellowed manifest listing 48 passengers aboard Train G0245. One name is circled in dried ink: "A. Vance — Stationmaster\'s Kin."'
    },
    {
      id: 2,
      level: 2,
      title: 'Stationmaster\'s Telegram',
      lockedTitle: 'Urgent Dispatch Slip (The Endless Corridor)',
      hint: 'Tucked in the upper-right alcove of the Clock Parlor after you shatter the Sun/Moon corridor loop.',
      summary: '"STOP DEPARTURE 11:45 STOP THE CONDUCTOR REFUSES TO HALT UNDER THE BLOOD MOON STOP" — dated October 31, 1924.'
    },
    {
      id: 3,
      level: 3,
      title: 'Blood Moon Ritual Log',
      lockedTitle: 'Sealed Crimson Dossier (The Blood Moon Express)',
      hint: 'Lies inside the unlit lower cargo bay of Chapter 3 — keep your flashlight ready to ward off The Shadow.',
      summary: 'Notes describing how the Conductor bound the train to an endless temporal rail to keep lost souls from fading into oblivion.'
    },
    {
      id: 4,
      level: 4,
      title: 'Shattered Watch Shard',
      lockedTitle: 'Missing Brass Gear (The Last Departure)',
      hint: 'Dropped in the lower-left engineer\'s corner of the Locomotive Control Room behind the first bulkhead.',
      summary: 'The missing brass gear from the Phantom Conductor\'s pocket watch, engraved with your family crest.'
    }
  ];

  // Tile legend:
  // '#' = Solid hull / steel wall
  // 'W' = Broken / moonlit window wall (blocks movement, casts outside rail light)
  // '.' = Open train floor
  // 'S' = Passenger seat (solid)
  // 'L' = Heavy luggage / crate (solid)
  // 'A' = Solid ONLY in NORMAL reality (passable ghost outline in HAUNTED)
  // 'B' = Solid ONLY in HAUNTED reality (passable shimmer in NORMAL)
  // 'D' = Exit door (solid until level exit unlocks)
  // 'V' = Security vault door (Level 3: solid until 3 panels powered)

  const LEVEL_CONFIGS = {
    1: {
      id: 1,
      chapterTag: 'CHAPTER 1 • EASY',
      name: 'The Silent Passenger',
      theme: 'Psychological Horror & Sound Stealth',
      difficulty: 'Easy',
      storyIntro:
        'You awaken to the rhythmic clatter of iron wheels. Rain lashes cracked windows as the abandoned passenger coach lurches through mist. At the center aisle stands a tall figure in a porcelain mask — blind, yet listening to every breath.',
      mechanicBriefing:
        'SOUND DETECTION: The Silent Passenger cannot see you, but hears every vibration. Walking creates a small sound wave; running (Shift) or kicking loose glass bottles creates a massive sound wave that draws it straight to that spot. Use E to hide under seats or inside storage lockers, and Space to toss a brass decoy chime.',
      controls: [
        'WASD / Arrows: Move quietly',
        'Shift: Run (LOUD sound wave)',
        'E: Collect / Hide / Unlock Exit',
        'Space: Toss Sound Decoy'
      ],
      objectiveText: 'Find 3 Ticket Fragments, avoid The Silent Passenger, and unlock the front Exit Door.',
      completionQuote: 'YOU SHOULD NOT HAVE BOARDED THIS TRAIN.',
      completionSummary:
        'As the punched ticket clicks into the forward latch, the porcelain mask snaps toward your footsteps — too late. You slip into the next carriage before the iron door slams shut.',
      ambientDarkness: 0.72,
      exteriorTheme: 'rain',
      hasFlashlight: false,
      playerSpawn: { col: 2.5, row: 6.5 },
      exitDoor: { col: 33, row: 6 },
      // 34 cols x 13 rows
      map: [
        '###WW######WW######WW######WW#####',
        '#..........#............#........#',
        '#.SS..SS...#..LL....SS..#..SS..L.#',
        '#..........#............#........#',
        '#....SS.......SS..SS.......SS....#',
        '#.................................#'.slice(0, 34),
        '#.................................D'.slice(0, 34).replace(/\.D$/, 'D#').slice(0, 34),
        '#.................................#'.slice(0, 34),
        '#....SS.......SS..SS.......SS....#',
        '#..........#............#........#',
        '#.L...SS...#..SS....LL..#..SS....#',
        '#..........#............#........#',
        '###WW######WW######WW######WW#####'
      ],
      flickerLights: [
        { col: 5.5, row: 6.5, radius: 190, color: 'rgba(255, 224, 160, 0.45)', flicker: true },
        { col: 15.5, row: 6.5, radius: 200, color: 'rgba(255, 210, 140, 0.42)', flicker: true },
        { col: 27.5, row: 6.5, radius: 190, color: 'rgba(255, 224, 160, 0.45)', flicker: true }
      ],
      items: [
        { id: 'frag1', type: 'ticket', label: 'Ticket Fragment I', col: 8.5, row: 2.5 },
        { id: 'frag2', type: 'ticket', label: 'Ticket Fragment II', col: 17.5, row: 10.5 },
        { id: 'frag3', type: 'ticket', label: 'Ticket Fragment III', col: 28.5, row: 1.5 },
        { id: 'ev1', type: 'evidence', evidenceId: 1, label: '1924 Passenger Manifest', col: 2.5, row: 11.5 }
      ],
      hidingSpots: [
        { id: 'h1', label: 'Under Seat Alcove', col: 4.5, row: 3.5 },
        { id: 'h2', label: 'Baggage Locker', col: 13.5, row: 1.5 },
        { id: 'h3', label: 'Sleeper Storage', col: 19.5, row: 9.5 },
        { id: 'h4', label: 'Conductor Alcove', col: 26.5, row: 3.5 },
        { id: 'h5', label: 'Front Luggage Chest', col: 29.5, row: 10.5 }
      ],
      noiseTraps: [
        { id: 'nt1', label: 'Broken Bottles', col: 11.5, row: 6.5, radius: 340 },
        { id: 'nt2', label: 'Loose Luggage Tin', col: 16.5, row: 5.5, radius: 340 },
        { id: 'nt3', label: 'Shattered Lantern', col: 24.5, row: 7.5, radius: 340 }
      ],
      enemies: [
        {
          id: 'silent_1',
          type: 'silent_passenger',
          name: 'The Silent Passenger',
          col: 20.5,
          row: 6.5,
          waypoints: [
            { col: 9.5, row: 6.5 },
            { col: 16.5, row: 6.5 },
            { col: 22.5, row: 6.5 },
            { col: 29.5, row: 6.5 },
            { col: 22.5, row: 5.5 },
            { col: 14.5, row: 7.5 }
          ]
        }
      ]
    },

    2: {
      id: 2,
      chapterTag: 'CHAPTER 2 • MEDIUM',
      name: 'The Endless Corridor',
      theme: 'Reality Manipulation & Spatial Puzzles',
      difficulty: 'Medium',
      storyIntro:
        'Beyond the passenger coach lies a hall of gilded mirrors and stopped clocks. Every reflection shows a twin train — one drowned in amber dust, the other warped in spectral frost. The corridor itself seems to loop endlessly.',
      mechanicBriefing:
        'REALITY SHIFT: Collect the Cracked Hand Mirror in the foyer, then press Space (or E at wall mirrors) to shift between NORMAL and HAUNTED realities. Paths, walls, ghosts, and mirror clues change between realities! Solve the Endless Corridor loop by matching its floor sigils, and read the mirrors to set the Grandfather Clock.',
      controls: [
        'WASD / Arrows: Move',
        'Shift: Run',
        'E: Read Mirrors / Clock Puzzle / Unlock',
        'Space: Shift Reality (Normal <-> Haunted)'
      ],
      objectiveText: 'Break the Endless Corridor loop, solve the Grandfather Clock puzzle (check Mirrors!), grab the Train Key, and escape.',
      completionQuote: 'TIME ON THIS TRAIN DOES NOT FLOW — IT FOLDS.',
      completionSummary:
        'The Grandfather Clock chimes eleven-forty-five. Behind its swinging pendulum, the brass Train Key drops into your palm and the warped corridor finally gives way.',
      ambientDarkness: 0.62,
      exteriorTheme: 'mist',
      hasFlashlight: false,
      playerSpawn: { col: 2.5, row: 7.5 },
      exitDoor: { col: 41, row: 7 },
      // 42 cols x 15 rows
      map: [
        '###WW######WW########WW########WW######W##',
        '#........#..........#..........#.........#',
        '#..S..S..#..AA..BB..#..........#..LL..S..#',
        '#........A..........A..........B.........#',
        '#........A..BB..AA..A..######..B.........#',
        '#..S.....#..........#..........A.........#',
        '#........B.....................A.........#',
        '#........B.....................B.........#',
        '#........B.....................B.........#',
        '#..L.....#..........#..........A.........#',
        '#........A..AA..BB..B..######..#.........#',
        '#........A..........B..........#.........#',
        '#..S..S..#..BB..AA..#..........#..S...L..#',
        '#........#..........#..........#.........#',
        '###WW######WW########WW########WW######W##'
      ],
      flickerLights: [
        { col: 5.5, row: 7.5, radius: 220, color: 'rgba(255, 208, 130, 0.45)', flicker: false },
        { col: 15.5, row: 7.5, radius: 210, color: 'rgba(120, 210, 255, 0.35)', flicker: true },
        { col: 25.5, row: 7.5, radius: 230, color: 'rgba(255, 190, 140, 0.35)', flicker: true },
        { col: 36.5, row: 7.5, radius: 240, color: 'rgba(250, 204, 21, 0.4)', flicker: false }
      ],
      items: [
        { id: 'hand_mirror', type: 'hand_mirror', label: 'Cracked Hand Mirror', col: 5.5, row: 7.5 },
        { id: 'ev2', type: 'evidence', evidenceId: 2, label: "Stationmaster's Telegram", col: 38.5, row: 1.5 }
      ],
      mirrors: [
        {
          id: 'm1',
          col: 6.5,
          row: 1.5,
          normalText: 'The gilded glass shows dusty brass rails. Shift to HAUNTED reality to read the hidden inscription.',
          hauntedText: 'BLOOD INSCRIPTION ON GLASS: "HOUR = XI (11). The eleventh hour seals the rails."'
        },
        {
          id: 'm2',
          col: 15.5,
          row: 12.5,
          normalText: 'A pale clock face flickers behind frost: "MINUTE = XLV (45)."',
          hauntedText: 'Scratch marks swirl inside the mirror: "Set the Clock to 11:45 — Minute XLV."'
        },
        {
          id: 'm3',
          col: 21.5,
          row: 5.5,
          normalText: 'LOOP RIDDLE: "Cross Gate I in NORMAL, Gate II in HAUNTED, Gate III in NORMAL to shatter the Endless Hall."',
          hauntedText: 'LOOP RIDDLE: "SUN (Normal) -> MOON (Haunted) -> SUN (Normal). Step on the three floor sigils in order!"'
        }
      ],
      loopPuzzle: {
        // Endless Corridor spans cols 21..29
        triggerCol: 29.2,
        resetCol: 21.8,
        sigils: [
          { index: 0, col: 23.0, row: 7.5, requiredReality: 'normal', label: 'SUN SIGIL (NORMAL)' },
          { index: 1, col: 25.5, row: 7.5, requiredReality: 'haunted', label: 'MOON SIGIL (HAUNTED)' },
          { index: 2, col: 28.0, row: 7.5, requiredReality: 'normal', label: 'SUN SIGIL (NORMAL)' }
        ]
      },
      clockPuzzle: {
        col: 36.5,
        row: 3.5,
        targetHour: 11,
        targetMinute: 45,
        rewardKeyCol: 36.5,
        rewardKeyRow: 5.2
      },
      hidingSpots: [
        { id: 'h2_1', label: 'Velvet Curtain', col: 11.5, row: 1.5 },
        { id: 'h2_2', label: 'Mirror Alcove', col: 27.5, row: 1.5 },
        { id: 'h2_3', label: 'Clock Wardrobe', col: 33.5, row: 12.5 }
      ],
      enemies: [
        {
          id: 'wraith_haunted',
          type: 'corridor_wraith',
          name: 'Haunted Wraith',
          activeReality: 'haunted',
          col: 15.5,
          row: 5.5,
          waypoints: [
            { col: 11.5, row: 5.5 },
            { col: 18.5, row: 5.5 },
            { col: 18.5, row: 9.5 },
            { col: 11.5, row: 9.5 }
          ]
        },
        {
          id: 'wraith_normal',
          type: 'corridor_wraith',
          name: 'Amber Wraith',
          activeReality: 'normal',
          col: 25.5,
          row: 11.5,
          waypoints: [
            { col: 22.5, row: 11.5 },
            { col: 28.5, row: 11.5 },
            { col: 28.5, row: 5.5 },
            { col: 22.5, row: 5.5 }
          ]
        }
      ]
    },

    3: {
      id: 3,
      chapterTag: 'CHAPTER 3 • HARD',
      name: 'The Blood Moon Express',
      theme: 'Survival, Resource Management & Intelligent AI',
      difficulty: 'Hard',
      storyIntro:
        'A crimson moon hangs directly above shattered freight roofs. The power grid is dead, hydraulic machinery still grinds in the dark, and three distinct predators now stalk the carriages.',
      mechanicBriefing:
        'LIMITED FLASHLIGHT & 3 ENEMY AIs: Press F to toggle your flashlight! THE SHADOW fears light and attacks if battery hits 0% or you walk in the dark unlit. THE STALKER tracks you from afar and lunges if you stand still too long. THE SCREAMER shrieks on noise or bright light, blinding you briefly and alerting all ghosts! Restore 3 Electrical Panels to unlock the Security Vault.',
      controls: [
        'WASD / Arrows: Move (keep moving vs Stalker!)',
        'F: Toggle Flashlight (repels Shadow!)',
        'Shift: Run (alerts Screamer!)',
        'E: Repair Panels / Grab Batteries & Key / Hide'
      ],
      objectiveText: 'Power all 3 Electrical Panels, unlock the Security Vault for the Emergency Key, and reach the Forward Bulkhead.',
      completionQuote: 'THE ENGINE ROARS AHEAD. SOMEONE IS STILL AT THE CONTROLS.',
      completionSummary:
        'Emergency floodlights snap on along the catwalk as the Vault bulkhead opens. Grabbing the Emergency Access Key, you sprint past grinding pistons toward the locomotive.',
      ambientDarkness: 0.9,
      exteriorTheme: 'bloodmoon',
      hasFlashlight: true,
      playerSpawn: { col: 2.5, row: 8.5 },
      exitDoor: { col: 43, row: 8 },
      // 44 cols x 17 rows
      map: [
        '###WW########WW#########WW########WW########',
        '#...........#...........#.........#........#',
        '#.SS...SS...#..LL...LL..#..SS..L..#........#',
        '#...........#...........#.........V........#',
        '#...........#...........#.........V........#',
        '#..####..####...........#..####...##########',
        '#...........#..............................#',
        '#..........................................#',
        '#..........................................#',
        '#..........................................#',
        '#...........#.....................#........#',
        '#..####..####...........#..####...#...SS...#',
        '#...........#...........#.........#........#',
        '#...........#...........#.........#........#',
        '#.LL...SS...#..SS...LL..#..LL..S..#........#',
        '#...........#...........#.........#........#',
        '###WW########WW#########WW########WW########'
      ],
      flickerLights: [
        { col: 4.5, row: 8.5, radius: 145, color: 'rgba(220, 38, 38, 0.32)', flicker: true },
        { col: 20.5, row: 8.5, radius: 135, color: 'rgba(220, 38, 38, 0.28)', flicker: true },
        { col: 39.5, row: 8.5, radius: 160, color: 'rgba(234, 179, 8, 0.25)', flicker: true }
      ],
      panels: [
        { id: 'p1', label: 'Sleeper Breaker Panel', col: 6.5, row: 1.5 },
        { id: 'p2', label: 'Cargo Hold Panel', col: 18.5, row: 14.5 },
        { id: 'p3', label: 'Generator Relay Panel', col: 29.5, row: 1.5 }
      ],
      items: [
        { id: 'bat1', type: 'battery', label: 'Battery Cell', col: 3.5, row: 15.5 },
        { id: 'bat2', type: 'battery', label: 'Battery Cell', col: 15.5, row: 1.5 },
        { id: 'bat3', type: 'battery', label: 'Battery Cell', col: 22.5, row: 12.5 },
        { id: 'bat4', type: 'battery', label: 'Battery Cell', col: 31.5, row: 15.5 },
        { id: 'bat5', type: 'battery', label: 'Battery Cell', col: 36.5, row: 12.5 },
        { id: 'med1', type: 'medkit', label: 'First-Aid Kit', col: 9.5, row: 3.5 },
        { id: 'med2', type: 'medkit', label: 'First-Aid Kit', col: 26.5, row: 14.5 },
        { id: 'med3', type: 'medkit', label: 'First-Aid Kit', col: 38.5, row: 14.5 },
        { id: 'ev3', type: 'evidence', evidenceId: 3, label: 'Blood Moon Ritual Log', col: 14.5, row: 15.5 },
        { id: 'em_key', type: 'key', label: 'Emergency Access Key', col: 39.5, row: 2.5 }
      ],
      hidingSpots: [
        { id: 'h3_1', label: 'Steel Locker', col: 2.5, row: 1.5 },
        { id: 'h3_2', label: 'Freight Crate', col: 13.5, row: 10.5 },
        { id: 'h3_3', label: 'Cargo Cabinet', col: 22.5, row: 2.5 },
        { id: 'h3_4', label: 'Medical Closet', col: 28.5, row: 15.5 },
        { id: 'h3_5', label: 'Engine Locker', col: 36.5, row: 15.5 }
      ],
      hazards: [
        { id: 'haz3_1', type: 'piston', label: 'Hydraulic Piston', col: 12, row: 7.5, axis: 'y', range: 1.8, speed: 1.9, phase: 0 },
        { id: 'haz3_2', type: 'piston', label: 'Rail Coupling Piston', col: 24, row: 8.5, axis: 'y', range: 2.0, speed: 2.2, phase: 1.6 },
        { id: 'haz3_3', type: 'spark', label: 'High-Voltage Arc', col: 34, row: 8.0, period: 2.8, activeDuration: 1.2, phase: 0.4 }
      ],
      enemies: [
        {
          id: 'stalker_1',
          type: 'stalker',
          name: 'The Stalker',
          col: 18.5,
          row: 6.5,
          waypoints: [
            { col: 8.5, row: 7.5 },
            { col: 18.5, row: 7.5 },
            { col: 27.5, row: 7.5 },
            { col: 18.5, row: 12.5 }
          ]
        },
        {
          id: 'screamer_1',
          type: 'screamer',
          name: 'The Screamer',
          col: 27.5,
          row: 12.5,
          waypoints: [
            { col: 15.5, row: 12.5 },
            { col: 27.5, row: 12.5 },
            { col: 30.5, row: 6.5 },
            { col: 20.5, row: 3.5 }
          ]
        },
        {
          id: 'shadow_1',
          type: 'shadow',
          name: 'The Shadow',
          col: 21.5,
          row: 1.5,
          waypoints: [
            { col: 14.5, row: 2.5 },
            { col: 22.5, row: 2.5 },
            { col: 26.5, row: 8.5 },
            { col: 15.5, row: 14.5 }
          ]
        }
      ]
    },

    4: {
      id: 4,
      chapterTag: 'CHAPTER 4 • VERY HARD',
      name: 'The Last Departure',
      theme: 'Final Boss, Time Manipulation & Multiple Endings',
      difficulty: 'Very Hard',
      storyIntro:
        'You step into the roaring locomotive engine room. Boiling steam, arcing dynamos, and crushing drive pistons guard the helm. At the throttle stands The Phantom Conductor, clutching a fractured golden pocket watch.',
      mechanicBriefing:
        'POCKET WATCH TIME CONTROL: Press 1 / 2 / 3 (or Q) to select FREEZE (stops moving pistons & arcs), REVERSE (rewinds you 3.5s & restores blown fuses), or SLOW (slows the Conductor & hazards). Press Space to cast! Activate all 3 Control Stations across the Conductor\'s 3 Boss Phases, then choose your escape!',
      controls: [
        'WASD / Arrows: Move | Shift: Run | F: Flashlight',
        '1 / 2 / 3 or Q: Choose Time Power (Freeze / Reverse / Slow)',
        'Space: Activate Pocket Watch Power',
        'E: Activate Stations / Repair / Escape'
      ],
      objectiveText: 'Activate all 3 Locomotive Control Stations, survive the Phantom Conductor\'s 3 phases, and reach the Escape Hatch (or Truth Altar).',
      completionQuote: 'YOU ESCAPED THE LAST DEPARTURE... BUT THE TRAIN IS STILL WAITING.',
      completionSummary: '',
      ambientDarkness: 0.68,
      exteriorTheme: 'storm',
      hasFlashlight: true,
      hasPocketWatch: true,
      playerSpawn: { col: 2.5, row: 8.5 },
      exitDoor: { col: 41, row: 8 },
      // 42 cols x 17 rows
      map: [
        '###WW#######WW###########WW#######WW######',
        '#..........#............#................#',
        '#..####....#....####....#....####........#',
        '#..........#............#................#',
        '#........................................#',
        '#..........#............#................#',
        '#..####....#....####....#....####........#',
        '#........................................#',
        '#........................................#',
        '#........................................#',
        '#..####....#....####....#....####........#',
        '#..........#............#................#',
        '#........................................#',
        '#..........#............#................#',
        '#..####....#....####....#....####........#',
        '#..........#............#................#',
        '###WW#######WW###########WW#######WW######'
      ],
      flickerLights: [
        { col: 5.5, row: 8.5, radius: 190, color: 'rgba(251, 146, 60, 0.4)', flicker: true },
        { col: 17.5, row: 8.5, radius: 200, color: 'rgba(56, 189, 248, 0.35)', flicker: true },
        { col: 32.5, row: 8.5, radius: 220, color: 'rgba(239, 68, 68, 0.4)', flicker: true }
      ],
      stations: [
        { id: 'st1', number: 1, label: 'Station 1: Boiler Pressure Valve', col: 17.5, row: 1.5 },
        { id: 'st2', number: 2, label: 'Station 2: Dynamo Regulator', col: 31.5, row: 15.5, needsFuseInPhase2: true },
        { id: 'st3', number: 3, label: 'Station 3: Master Brake Console', col: 36.5, row: 1.5 }
      ],
      secretAltar: {
        col: 37.5,
        row: 12.5,
        label: 'Soul Release Altar (Truth)'
      },
      items: [
        { id: 'bat4_1', type: 'battery', label: 'Dynamo Cell', col: 6.5, row: 15.5 },
        { id: 'bat4_2', type: 'battery', label: 'Dynamo Cell', col: 22.5, row: 1.5 },
        { id: 'bat4_3', type: 'battery', label: 'Dynamo Cell', col: 28.5, row: 9.5 },
        { id: 'med4_1', type: 'medkit', label: 'Medkit', col: 7.5, row: 1.5 },
        { id: 'med4_2', type: 'medkit', label: 'Medkit', col: 20.5, row: 15.5 },
        { id: 'med4_3', type: 'medkit', label: 'Medkit', col: 34.5, row: 8.5 },
        { id: 'ev4', type: 'evidence', evidenceId: 4, label: 'Shattered Watch Shard', col: 2.5, row: 15.5 }
      ],
      hazards: [
        { id: 'haz4_1', type: 'piston', label: 'Boiler Piston', col: 15.5, row: 3.5, axis: 'x', range: 2.2, speed: 2.6, phase: 0 },
        { id: 'haz4_2', type: 'spark', label: 'Tesla Rail Arc', col: 17.5, row: 4.5, period: 2.4, activeDuration: 1.3, phase: 0.2 },
        { id: 'haz4_3', type: 'piston', label: 'Dynamo Piston', col: 29.5, row: 13.5, axis: 'x', range: 2.2, speed: 2.9, phase: 1.2 },
        { id: 'haz4_4', type: 'spark', label: 'Dynamo Surge', col: 32.5, row: 12.5, period: 2.2, activeDuration: 1.2, phase: 1.0 },
        { id: 'haz4_5', type: 'piston', label: 'Master Crank Piston', col: 34.5, row: 3.5, axis: 'x', range: 2.3, speed: 3.2, phase: 0.7 }
      ],
      enemies: [
        {
          id: 'phantom_conductor',
          type: 'phantom_conductor',
          name: 'The Phantom Conductor',
          col: 27.5,
          row: 8.5,
          waypoints: [
            { col: 12.5, row: 8.5 },
            { col: 24.5, row: 4.5 },
            { col: 34.5, row: 8.5 },
            { col: 24.5, row: 12.5 }
          ]
        }
      ]
    }
  };

  // Fix map row widths and exact exit door markers cleanly during load
  Object.values(LEVEL_CONFIGS).forEach((cfg) => {
    const rows = cfg.map.length;
    const cols = cfg.map[0].length;
    cfg.cols = cols;
    cfg.rows = rows;
    cfg.map = cfg.map.map((line, r) => {
      let rowStr = line.padEnd(cols, '#').slice(0, cols);
      if (cfg.exitDoor && cfg.exitDoor.row === r) {
        const c = cfg.exitDoor.col;
        rowStr = rowStr.slice(0, c) + 'D' + rowStr.slice(c + 1);
      }
      return rowStr;
    });
  });

  window.GhostTrain.TILE = TILE;
  window.GhostTrain.EVIDENCE_DATA = EVIDENCE_DATA;
  window.GhostTrain.LEVEL_CONFIGS = LEVEL_CONFIGS;
})();
