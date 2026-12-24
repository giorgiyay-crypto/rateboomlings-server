module.exports = {
    url: "BoomCheckPromo.php",
    func: async (q, s, db) => {
        let user = await db.getUser(q.body);
        if (!user) return s.send("-1");

        const promoCodes = {
            "welcome": 500,
            "boom2026": 1000,
            "vip": 2500
        };

        const code = (q.body.promo || "").trim().toLowerCase();

        if (!promoCodes[code]) {
            return s.send("0");
        }

        if (!user.redeemedPromos) {
            user.redeemedPromos = [];
        }

        if (user.redeemedPromos.includes(code)) {
            return s.send("0");
        }

        user.redeemedPromos.push(code);
        db.write();

        return s.send(String(promoCodes[code]));
    }
};
