const e = require("express");
const a = e();
const fs = require("fs");
const files = fs.readdirSync("./route");
const low = require('lowdb');
const FileSync = require('lowdb/adapters/FileSync');
const adapt = new FileSync('db.json');
const db = low(adapt);

db.defaults({ users: [] }).write();
db.getUser = getUser

a.use(e.urlencoded({ extended: true }));
a.use(e.json());

// 1. MyLead S2S Postback (Credits pending Tapjoy Gold to user's udid)
// Set MyLead Postback URL to: https://rateboomlings-server.onrender.com/tapjoy/postback?user=[player_id]&gold=[virtual_currency]
a.get('/tapjoy/postback', (q, s) => {
    const udid = q.query.user;
    const gold = Math.round(Number(q.query.gold || 0));

    if (!udid || gold <= 0) {
        return s.status(400).send('Invalid parameters');
    }

    const user = db.get("users").find({ udid: udid }).value();
    if (!user) {
        return s.status(404).send('User not found');
    }

    const currentPending = Number(user.pendingGold || 0);
    db.get("users")
        .find({ udid: udid })
        .assign({ pendingGold: currentPending + gold })
        .write();

    console.log(`[Tapjoy] Added ${gold} pending Gold to ${udid}`);
    return s.status(200).send('OK');
});

// 2. Legacy Tapjoy Connect & Balance Check (Boomlings calls this to claim pending Gold)
a.all(['/connect', '/get_vg_store_items/user_account', '/points/spend'], (q, s) => {
    const udid = q.query.udid || (q.body && q.body.udid);
    let points = 0;

    if (udid) {
        const user = db.get("users").find({ udid: udid }).value();
        if (user && user.pendingGold > 0) {
            points = Number(user.pendingGold);
            // Reset pendingGold once Boomlings reads it so it isn't awarded twice
            if (q.path.includes('user_account')) {
                db.get("users").find({ udid: udid }).assign({ pendingGold: 0 }).write();
            }
        }
    }

    s.set('Content-Type', 'application/xml');
    return s.status(200).send(`<?xml version="1.0" encoding="UTF-8"?>
<TapjoyConnectReturnObject>
  <Success>true</Success>
  <UserAccountObject>
    <TapPoints>${points}</TapPoints>
    <CurrencyName>Gold</CurrencyName>
  </UserAccountObject>
</TapjoyConnectReturnObject>`);
});

for(let i of files){
    const route = fs.readdirSync("./route/" + i);
    for(let s of route){
        if(s.endsWith(".js")){
            const file = require("./route/" + i  + "/" + s);
            a.post("/Boomlings/" + file.url, async(q, s)=>{
                console.log(`${q.url} has been called.`);
                await file.func(q, s, db)
            })
        }
    }
}

a.post('*', function(q, s){
    console.log(`${q.url} is invalid!`);
    s.status(404).send('-1')
});

a.get('*', function(q, s){
    s.status(404).send('Nothing to see here.');
});

a.listen(80, () => {
    console.log('Server started!');
})

async function getUser(userData){
    let user = db.get("users").find({ udid: userData.udid, secret: userData.secret }).value()
    if(!user){
        db.get("users").push({
            udid: userData.udid,
            secret: userData.secret,
            refID: genRefID(),
            ref: "",
            refs: 0,
            daily: {
                sinceLastDaily: 0,
                streak: 1
            },
            context: "",
            name: "",
            score: "",
            banned: false,
            pendingGold: 0
        }).write()
        user = db.get("users").find({ udid: userData.udid, secret: userData.secret }).value()
    }
    return user
}

function genRefID(){
    const symbols = "QWERTYUIOPASDFGHJKLZXCVBNMqwertyuiopasdfghjklzxcvbnm0123456789".split("");
    let refID = "";

    for(let i = 0; i < 6; i++)
        refID += symbols[random(0, symbols.length - 1)]
    
    return refID
}

function random(min, max) {
    return Math.round(Math.random() * (max - min)) + min
}
