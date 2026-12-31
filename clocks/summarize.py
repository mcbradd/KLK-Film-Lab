"""Summarize GPU queries and closest clock observations. No hardware access."""
from pathlib import Path
import json, argparse, statistics
def median(values):
    return statistics.median(values) if values else None
def summarize(run,interval):
    report=dict(name=run['name'],warm=run['warm'],monitored=run['monitored'],
                position=2 if (run['name']=='original')==run['reverse'] else 1,
                clockCount=len(run['clock']),clockErrors=run['clockErrors'],groups=[])
    profile=run['profile']
    for group in profile['groups']:
        rows=group['rows']
        valid=[row for row in rows if row['status']=='valid']
        paired=[]
        for i in range(0,len(rows),4):
            block=rows[i:i+4]
            if len(block)==4 and all(row['status']=='valid' for row in block):
                paired.append((sum(r['ns'] for r in block if r['effects'])-sum(r['ns'] for r in block if not r['effects']))/2e6)
        clocks=[]
        for row in valid:
            if not run['clock']:continue
            ts=profile['timeOriginMS']+row['issuedMS']
            nearest=min(run['clock'],key=lambda x:abs(x['ms']-ts))
            distance=abs(nearest['ms']-ts)
            if distance<=interval:
                clocks.append((nearest,distance))
        groupSummary=dict(point=group['point'],valid=len(valid),invalid=len(rows)-len(valid),
            onMS=median([r['ns']/1e6 for r in valid if r['effects']]),
            offMS=median([r['ns']/1e6 for r in valid if not r['effects']]),
            pairedMS=median(paired),pairs=len(paired),clockMatches=len(clocks),
            distinctClocks=len({x['ms'] for x,_ in clocks}),
            graphicsMHz=median([x['graphicsMHz'] for x,_ in clocks]),
            memoryMHz=median([x['memoryMHz'] for x,_ in clocks]),
            clockDistanceMS=median([delta for _,delta in clocks]))
        report['groups'].append(groupSummary)
    return report

def compare(runs):
    comparisons=[]
    for mode in ['monitored','warm','position']:
        fields=[key for key in ['monitored','warm','position','name'] if key!=mode]
        primary=1 if mode=='position' else False
        for first in runs:
            if first[mode]!=primary:continue
            other=next((r for r in runs if r[mode]!=primary and all(r[k]==first[k] for k in fields)),None)
            if not other:continue
            for a,b in zip(first['groups'],other['groups']):
                if a['onMS'] is None or b['onMS'] is None:continue
                comparisons.append(dict(mode=mode,controls={k:first[k] for k in fields},
                    point=a['point'],firstMS=a['onMS'],secondMS=b['onMS'],deltaMS=b['onMS']-a['onMS'],
                    firstClockMHz=a['graphicsMHz'],secondClockMHz=b['graphicsMHz']))
    return comparisons

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('trace',type=Path)
    parser.add_argument('--output',type=Path)
    args=parser.parse_args()
    data=json.loads(args.trace.read_text())
    runs=[summarize(run,data['intervalMS']) for run in data['runs']]
    summary=dict(runs=runs,comparisons=compare(runs))
    dest=args.output or args.trace.with_name(args.trace.stem+'-summary.json')
    dest.write_text(json.dumps(summary,indent=2))
    for run in runs:
        print(run['name'],run['position'],run['monitored'],run['warm'],[(round(g['onMS'],3) if g['onMS'] is not None else None,g['graphicsMHz']) for g in run['groups']])
