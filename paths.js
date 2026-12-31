export const paths=[
 {area:'Playback & camera',ids:['playback','orbit','drag'],lead:'drag',decision:'Preserve the selected yaw when the audience scrubs or resumes. Both mouse and emulated touch held the view in revision 07.'},
 {area:'Rig & face',ids:['studio','rig','gaze'],lead:'rig',decision:'Remap joints by name and check their bind transforms. The three source rigs share names, but 64 of 65 indices move in the assembled skin.'},
 {area:'Hands & blade',ids:['contact','grip','elbow','revision','clearance','blade','mount'],lead:'clearance',decision:'Keep the immediate pull and the existing palm anchor. A short thumb hold is an option if the action timing changes.'},
 {area:'Hair & fabric',ids:['cloth','strip','cache','hair','hairfit','wind','quathair','subhair'],lead:'cache',decision:'Bake positions for scrubbing. Keep solver history for edits that resume motion from a checkpoint.'},
 {area:'Wings & lighting',ids:['wings','hinge','layers','contrast','rim','turnlight','edge','sweep'],lead:'edge',decision:'The copper edge keeps more detail inside the wings but weakens parts of the diagonal outline. Keep the original mounts until the roots can stay attached through the fold.'},
 {area:'Trails & ground',ids:['trails','tubes','ground'],lead:'tubes',decision:'Use a fixed world-space cross section for trails that must hold during an orbit. Reconstruct short-lived marks from dated cues after a seek.'},
 {area:'Audio sync',ids:['sync','transport','clock','mute','preference'],lead:'clock',decision:'A media-led clock kept the measured animation aligned after scrubs. Check audible output and recovery from a stall before adoption.'},
 {area:'Editing & delivery',ids:['edit','lens','texture','webp','delivery','combined'],lead:'delivery',decision:'Keep the full-resolution maps and use lossless method 4 for the review copy. Transfer camera edits to the motion track separately.'}
]
