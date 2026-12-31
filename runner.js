onmessage=async({data})=>postMessage(await (await import('./'+data+'/test.mjs')).run())
