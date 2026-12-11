const symbols = ["🍒", "🍋", "🔔", "⭐", "💎", "7️⃣"];
        let balance = window.CoinBank.get();
        const costPerSpin = 10;

        function updateDisplayedBalance() {
            balance = window.CoinBank.get();
            const mainBalance = document.getElementById("mainBalance");
            if (mainBalance) mainBalance.innerText = balance;

            const balanceElement = document.getElementById("balance");
            if (balanceElement) balanceElement.innerText = balance;
        }

        function spin() {
            balance = window.CoinBank.get();
            if (balance < costPerSpin) {
                document.getElementById("message").innerText = "❌ Vous n'avez plus assez de jetons !";
                document.getElementById("message").style.color = "#ff4d4d";
                return;
            }

            balance = window.CoinBank.add(-costPerSpin);
            updateDisplayedBalance();

            const btn = document.getElementById("spinBtn");
            btn.disabled = true;
            document.getElementById("message").innerText = "Ça tourne...";
            document.getElementById("message").style.color = "#ffcc00";

            const r1 = document.getElementById("reel1");
            const r2 = document.getElementById("reel2");
            const r3 = document.getElementById("reel3");
            const r4 = document.getElementById("reel4");
            const r5 = document.getElementById("reel5");


            // Animation rapide de mélange (effet visuel)
            let counter = 0;
            const interval = setInterval(() => {
                r1.innerText = symbols[Math.floor(Math.random() * symbols.length)];
                r2.innerText = symbols[Math.floor(Math.random() * symbols.length)];
                r3.innerText = symbols[Math.floor(Math.random() * symbols.length)];
                r4.innerText = symbols[Math.floor(Math.random() * symbols.length)];
                r5.innerText = symbols[Math.floor(Math.random() * symbols.length)];
                counter++;

                if (counter > 15) {
                    clearInterval(interval);
                    
                    // Tirage final des symboles définitifs
                    const final1 = symbols[Math.floor(Math.random() * symbols.length)];
                    const final2 = symbols[Math.floor(Math.random() * symbols.length)];
                    const final3 = symbols[Math.floor(Math.random() * symbols.length)];
                    const final4 = symbols[Math.floor(Math.random() * symbols.length)];
                    const final5 = symbols[Math.floor(Math.random() * symbols.length)];


                    r1.innerText = final1;
                    r2.innerText = final2;
                    r3.innerText = final3;
                    r4.innerText = final4;
                    r5.innerText = final5;

                    checkWin(final1, final2, final3, final4, final5);
                    btn.disabled = false;
                }
            }, 100);
        }

        function checkWin(s1, s2, s3, s4, s5) {
            const msg = document.getElementById("message");
            const reels = [s1, s2, s3, s4, s5];
            const hasFourMatching = reels.some((symbol) =>
                reels.filter((reelSymbol) => reelSymbol === symbol).length >= 4
            );
            
            if ((s1 === s2) && (s1 === s3) && (s1 === s4) && (s1 === s5)) {
                let winAmount = 100;
                if (s1 === "7️⃣" || s1 === "💎") winAmount = 500; // Gros lot pour les symboles rares
                
                balance = window.CoinBank.add(winAmount);
                updateDisplayedBalance();
                msg.innerText = `🎉 JACKPOT ! Vous gagnez ${winAmount} jetons !`;
                msg.style.color = "#4cd137";
            } else if (hasFourMatching) {
                const winAmount = 105;
                balance = window.CoinBank.add(winAmount);
                updateDisplayedBalance();
                msg.innerText = `🎉 4 symboles identiques ! Vous gagnez ${winAmount} jetons !`;
                msg.style.color = "#4cd137";
            
            } else if (reels.some((symbol) =>
                reels.filter((reelSymbol) => reelSymbol === symbol).length >= 3
            )) {
                const winAmount = 15;
                balance = window.CoinBank.add(winAmount);
                updateDisplayedBalance();
                msg.innerText = `🎉 3 symboles identiques ! Vous gagnez ${winAmount} jetons !`;
                msg.style.color = "#4cd137";
            } else {
                msg.innerText = "😢 Perdu, retentez votre chance !";
                msg.style.color = "#ff5252";
            }
        }

        window.addEventListener("storage", (event) => {
            if (event.key === window.CoinBank.key) updateDisplayedBalance();
        });