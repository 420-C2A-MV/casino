(() => {
    const key = "juniorCasinoCoins";

    function set(amount) {
        const coins = Math.max(0, Math.floor(Number(amount) || 0));
        localStorage.setItem(key, String(coins));
        return coins;
    }

    function get() {
        const saved = localStorage.getItem(key);
        if (saved === null) return set(150);

        const coins = Number(saved);
        return Number.isFinite(coins) && coins >= 0 ? coins : set(150);
    }

    window.CoinBank = { key, get, set, add: (amount) => set(get() + amount) };
})();