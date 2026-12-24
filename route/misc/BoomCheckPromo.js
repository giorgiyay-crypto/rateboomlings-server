for(let i of files){
    const route = fs.readdirSync("./route/" + i);
    for(let s of route){
        if(s.endsWith(".js")){
            const file = require("./route/" + i  + "/" + s);
            a.post("/Boomlings/" + file.url, async(q, s)=>{ ... })
        }
    }
}
