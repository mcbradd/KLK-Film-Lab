// First paint and no-WebGL reading mode both use these lessons.
export const lessons = [
  {
    id:'light',file:'wings', title:'Rim lighting', accent:'#ffb47b',
    ask:'Turn the wings, then switch off the light. Which feathers blend together?',
    modes:['Light off','Light on'], range:'Light strength', initial:.78,
    why:['Raise the light to separate the dark feathers.','Copper edges separate the feathers. Check the back, too.'],
    tip:'Light the edges that explain the shape. Too much light can wash out the smaller grooves. Here a copper strip follows each bevel, while light skims the surfaces that turn away from you.',
    test:'In the film tests, a copper edge made some rear details clearer but weakened parts of the diagonal outline. Check more than the hero angle.',
    studies:['edge','rim','contrast','turnlight','surround','heart','heartturn','wave','waveseat','wavefilm','wavefade','waveguard','wavemotion','sweep','combined']
  },{
    id:'trails',title:'Energy trails', accent:'#64e1e9',
    ask:'Turn the frozen trail. Watch the white shape inside the gold ring as you switch from tube to ribbon.',
    modes:['Flat ribbon','Round tube'],initial:1,
    why:['The white line turns inside the ring. The flat ribbon keeps facing you, even on pause.','The white disc shows the round end of the tube. Its edges stay fixed as you turn.'],
    tip:'For a fixed camera, a ribbon can suggest volume with very little geometry. Use a tube when the viewer can pause and walk around the effect.',
    test:'The ring marks a slice through the trail. Look for the core hiding the far side of the stream. The original study tests a larger set of spiral paths.',
    studies:['trails','tubes','gpu09','clocks','seams09','wrap','filaments','waist','tempo']
  },{
    id:'scarf',title:'Cloth in wind',accent:'#f699a3',
    ask:'Play the breeze. Compare a gentle ripple with a gust and follow the trim from the fixed end to the tip.',
    modes:['Light breeze','Add gust'],range:'Wind strength',initial:.88,
    why:['The star clasp holds the cloth in place. Increase the wind to send a wave down the fabric.','The free end travels farther than the fabric near the pin. Pause to inspect the folds.'],
    tip:'Start a piece of secondary motion with its attachment. Keep that point still, increase the motion toward the tip and delay each fold slightly.',
    test:'This is a hand-designed traveling wave. It shows how a wind control can work. A cloth solver also has to handle stretch, weight and collisions.',
    studies:['wind','take','fraction','strip','cloth','loomphase','cache','inertia']
  },{
    id:'grip',title:'Grip tracking',accent:'#ffbd6e',
    ask:'Can the claw hold a moving part? Compare a copied pose with a joint solver, then push the part out of reach.',
    modes:['Copy pose','Track part'],range:'Target distance',option:true, initial:1,
    why:['The arm keeps the old bend. The lines show how far its pads slip away from the part.','The solver bends the elbow to meet the part. Push it too far and the arm runs out of reach.'],
    tip:'Inverse kinematics works backward from the point you want to touch. Solve for the wrist, allow for the length of the hand and check the fingertips.',
    test:'This arm bends in one plane with a chosen elbow direction. It cannot stretch. Real hands also need finger poses, shoulder motion and collision checks.',
    studies:['contact','refit','grip','pull','ignition','glow','handoff','elbow','clearance','mount','blade','revision','rig','prop','neutral','transfer09','rigfit','neck','reopen','topology','bend','exposed','pose','skin09','worn','wearvis','finalarm','deptharm','arcfix','affview','bakearm','bakeview','guardarm','offarm','shared','pairshift','reach','bindroll']
  },{
    id:'surface',title:'Surface detail',accent:'#7fdcbd',
    ask:'Play the moving light and switch off the moth pattern. Does the outline of the medal change?',
    modes:['Smooth','Embossed'],range:'Relief strength',initial:1,
    why:['The flat face catches one broad reflection. Add the pattern to break it into smaller highlights.','The pattern looks raised, but the face is still flat. Turn the medal sideways to check.'],
    tip:'A normal map tells the light which direction each tiny patch seems to face. Use it for fine detail. Model the shapes that need to change the outline.',
    test:'Here the pattern is generated in the browser. The film experiment measures how image compression changes these lighting directions.',
    studies:['texture','webp','resident','blocks','half','scenebc']
  },{
    id:'fold',file:'wings',title:'Wing hinges',accent:'#ffb47b',
    ask:'Pull the feather layers apart. Look beside the gold pin, then play the fold. What holds the wings on?',
    modes:['Attached','Spaced out'],range:'Layer spacing',initial:1,
    why:['The feather roots sit on the pin. From the side you can see how tightly the layers are packed.','There is space between the layers, but their roots now float behind the pin. Turn to a side view.'],
    tip:'Clearing an overlap can break an attachment. Check the roots throughout the fold. The front view alone can hide a large gap.',
    test:'This model exaggerates the offset. The measured mount held the feathers together, but its connectors hit the actor. Check the body as well as the hinge.',
    studies:['layers','hinge','wings','spacing','socket','actor','carrier','seat','taper','arc','guides','route09','sleeve','pivot','housing','size']
  },{
    id:'hair',title:'Hair clearance',accent:'#e6a5cc',
    ask:'Follow the highlighted lock past the shoulder. Can you lift it clear without moving the rest of the hair?',
    modes:['Original','Lift strand'],range:'Local lift',initial:0,
    why:['Part of the strand sinks through the shoulder. Turn sideways to see where it disappears.','The gold lock lifts away from the shoulder. Scrub to check for a pink contact marker.'],
    tip:'Correct the smallest area that fixes the contact. Raising all the hair can introduce new collisions elsewhere. Check the full width of a strand between poses.',
    test:'The rounded shoulder stands in for the collision surface. This authored bend illustrates a local correction. The earlier film test needed a local lift. The newer hair passed its shoulder checks without one.',
    studies:['filament','hair','hairfit','quathair','spinclock','subhair','strength','morph','decoded','nape','falloff','profile','perspective','hairfollow','layerseek','coverage2026','strandfit','inertia','sleevehair','foldpair','silktorque']
  },{
    id:'lens',title:'Lens choice',accent:'#ff9772',
    ask:'Zoom in on the gate. Watch where the mountain sits behind it as the edges of the shot fall away.',
    modes:['Wide','Tight'],range:'Focal length',initial:.3,
    why:['The wide shot includes the edges of the island. The lens takes in a larger angle.','The gate fills more of the shot. The mountain stays lined up because the camera has not moved.'],
    tip:'A longer lens narrows the view from a fixed position. Move the camera instead and nearby objects shift against the background. Drag to try that second change.',
    test:'The miniature uses a 24 mm sensor height and an exaggerated zoom. The film experiment transfers a much smaller lens edit to specific frames.',
    studies:['lens','edit','drag','orbit','blind','playback','framing','portrait','eyetrack','glance','eyetime','lids','eyeview','island','sight','fringe','seamblink','iris','blinkfit','lidprecision','midface','headcheck','hairmark','hairpose','haircap','hairfinal','jaw','chinfit','chinview','chinshape','chinproof','chinlight','throat','texseam','neckjoin','neckview','neck-sanity','turn','travel','stability','skyfix','sustain','prime','preload','poster','midplay','stalls','delayed','offscreen','response','continuity','feedback','spark','later','fullprime','assembly','joinplay','joinview','gesture','tapstudy','touchfix','precision','touchqa','recovery','early','start','rafresume','clipjoin']
  },{
    id:'ground',title:'Landing marks',accent:'#8fcbff',initial:1,
    ask:'The player jumped past a step. At frame 240, switch to visited steps only. Which footprint disappears?',
    modes:['Visited only','Rebuild marks'],
    why:['A skipped landing leaves no mark in the player’s memory. Try rebuilding the marks from the clock.','The floor checks recent steps. At frame 240 both prints appear, even after a jump.'],
    tip:'Store each landing time and position. When a player rewinds, draw only the marks that are still young enough to be visible.',
    test:'At frame 240, the example skips the right step at 231 and visits the left at 239. Each mark lasts 36 frames. The timing and positions come from the public cue list. The footprints are illustrative.',
    studies:['ground','sole','grounding','mark']
  }
]
export const byId = new Map(lessons.map(item=>[item.id,item]))
