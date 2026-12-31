"""Generate a separate media-led r06 copy. Run patch.py INPUT.html OUTPUT.html."""
from pathlib import Path
import sys


def patch(source):
    changes = [
        ('function cd(){if(jt){if(!Q.playing||Qi||Ht||jt.muted)',
         'let mediaFailed=false;function cd(){if(jt){if(!Q.playing||Qi||Ht||jt.muted||document.hidden||mediaFailed)'),
        ('(jt.paused||Math.abs(jt.currentTime-Q.frame/Gn)>.125)',
         '(jt.paused||jt.ended)'),
        ('jt.paused&&jt.play().catch(()=>{})',
         'jt.paused&&jt.play().catch(error=>{if(error.name!=="AbortError")mediaFailed=true})'),
        ('Q.frame+=e*Gn*Q.speed,Q.frame>=ud',
         'Q.frame=jt&&!Ht&&!jt.muted&&!document.hidden&&!mediaFailed&&!jt.error&&!jt.ended&&!jt.paused?'
         'jt.seeking||jt.readyState<3?Q.frame:Math.max(Q.frame,jt.currentTime*Gn):Q.frame+e*Gn*Q.speed,Q.frame>=ud'),
        ('function fc(s){Q.poster=!1,',
         'function fc(s){jt?.pause(),Q.poster=!1,'),
    ]
    for before, after in changes:
        if source.count(before) != 1:
            raise ValueError(f"Expected one r06 match for {before}")
        source = source.replace(before, after)
    return source


if __name__ == '__main__':
    with Path(sys.argv[2]).open('xb') as output:
        output.write(patch(Path(sys.argv[1]).read_bytes().decode()).encode())
