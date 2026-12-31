export async function run(){
 const read=name=>fetch(new URL(name+'.json',import.meta.url)).then(r=>r.json())
 const [trace,browser]=await Promise.all(['trace','browser'].map(read))
 if(trace.length!==120||browser.length!==24)throw Error('Incomplete views')
 const pick=(rows,frame,view)=>rows.find(r=>r.frame===frame&&r.view===view)
 return {cpuViews:trace.length,browserViews:browser.length,
  directed49:{cpu:pick(trace,49,'directed'),browser:pick(browser,49,'directed')},
  raised285:{cpu:pick(trace,285,'90:25'),browser:pick(browser,285,'raised')},
  profile180:pick(browser,180,'profile'),
  all:browser}
}
