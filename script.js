document.addEventListener("DOMContentLoaded", () => {
    const content = document.getElementById("content");

    // normalize page names so "Huntrix" and "huntrix" behave the same
    function norm(page) {
        return String(page || "").trim().toLowerCase();
    }

    // load page into <main>
    async function loadPage(rawPage) {
        const page = norm(rawPage) || "huntrix";
        console.log("Loading page:", page);

        try {
            const res = await fetch(`/pages/${page}.html`);
            if (!res.ok) throw new Error(`Fetch failed (${res.status})`);
            const html = await res.text();
            content.innerHTML = html;
            window.scrollTo(0, 0);


            // push state (so back/forward work)
            history.pushState({ page }, "", `#${page}`);

            // call per-page initializer(s) if needed
            runPageScripts(page);
        } catch (err) {
            console.error("loadPage error:", err);
            content.innerHTML = `<section style="padding:24px"><h2>404 - Page not found</h2><p>Could not load <code>${page}</code></p></section>`;
        }
    }

    // run page-specific JS
    function runPageScripts(page) {
        if (page === "huntrix") initHuntrixPage(); // lowercase check
        // add other pages here if they need JS
    }

    // Use delegation for the huntrix images area
    function initHuntrixPage() {
        const imagesContainer = content.querySelector(".imgHuntrixTrio");
        const description = content.querySelector("#huntrixText");
        if (!imagesContainer || !description) {
            console.warn("Huntrix elements not found (images or description).");
            return;
        }

        // descriptions map
        const memberDescriptions = {
            zoey: `<strong>Zoey</strong> is the youngest member of Huntrix and serves as the group’s rapper and lyricist. Her origin is Korean-American: she
                    was raised in Burbank, California, before moving to South Korea to join Huntrix.
                    <br> <br>
                    In combat, Zoey is skilled in knife-fighting (using weapons called “shin-kal”) and brings a creative, energetic style
                    both on stage and in battle.
                    <br> <br>
                    Personality wise, Zoey is playful, bubbly, full of youthful energy. She sometimes struggles with insecurities about her
                    role and identity, but her passion for music and her team give her drive. She brings a fresh perspective to the group
                    thanks to her bicultural upbringing.`,
            rumi: `<strong>Rumi</strong> is the leader and main vocalist of Huntrix. Her late mother was a K-pop 
                    star who secretly worked as a demon hunter, due to her demon father and demon hunter mother Rumi herself is
                    half-demon and half-human, a fact she hides from her bandmates and the public because she fears being seen as a
                    “mistake.”
                    <br> <br>
                    Rumi's fight style is based on speed and precision, using swift, accurate strikes with her sword for close-range combat. 
                    Her unique heritage grants her powerful abilities — including spirit magic and sonic resonance — and the potential to
                    both create and destroy the Honmoon barrier.
                    <br> <br>
                    Personality-wise, Rumi is determined, protective, deeply loyal to her team, yet struggles with shame and fear about her
                    demonic side. Over the course of the story she learns to accept both halves of her nature and uses her voice and
                    leadership to inspire hope in her fans and strength in her teammates.`,
            mira: `<strong>Mira</strong> is the choreographer, lead dancer and a principal combatant in Huntrix. She was labeled a “problem 
                    child” in her family, seen as the rebellious one, and later left her wealthy
                    family context to fully commit to being a demon hunter and idol.
                    <br> <br>
                    Mira’s fighting ability includes spear combat and hand-to-hand skills; she blends artistic choreography with fierce
                    warrior proficiency. Her weapon (the “woldo” or curved moon blade) underscores how her dance and battle styles merge.
                    <br> <br>
                    In terms of personality, Mira is blunt, sarcastic, and very observant. She keeps the team grounded, questions Rumi’s
                    sudden changes when they arise, and is protective of her friends. Though tough, she has a caring side and shows
                    vulnerability when her beliefs are challenged (especially upon learning Rumi’s secret).`
        };

        // make transitions smooth
        description.style.transition = "opacity 160ms ease";

        // clear any previous highlight classes
        imagesContainer.querySelectorAll("img").forEach(i => i.classList.remove("selected-member"));

        // delegation: single listener for all current & future images inside the container
        imagesContainer.addEventListener("click", onImageClick);

        // Optional: keyboard accessibility (Enter/Space on focused image)
        imagesContainer.addEventListener("keydown", (e) => {
            if (e.key === "Enter" || e.key === " ") {
                const focused = document.activeElement;
                if (focused && focused.tagName.toLowerCase() === "img" && imagesContainer.contains(focused)) {
                    focused.click();
                }
            }
        });

        function onImageClick(e) {
            const img = e.target.closest("img");
            if (!img || !imagesContainer.contains(img)) return;

            const member = (img.dataset.member || "general").toLowerCase();
            console.log("Member clicked:", member);

            // UI feedback: highlight selected image
            imagesContainer.querySelectorAll("img").forEach(i => i.classList.remove("selected-member"));
            img.classList.add("selected-member");

            // fade out -> change text -> fade in
            description.style.opacity = 0;
            setTimeout(() => {
                description.innerHTML = memberDescriptions[member] || memberDescriptions.general;
                description.style.opacity = 1;
            }, 160);
        }

        // cleanup function in case the page gets unloaded/overwritten later
        // (not strictly necessary, but prevents stacked listeners if you re-init somehow)
        // store it so you can remove it later if you want:
        // imagesContainer._huntrix_cleanup = () => imagesContainer.removeEventListener("click", onImageClick);
    }

    // navigation: delegate clicks from any [data-page] element (nav + logo + sidebar)
    document.addEventListener("click", (ev) => {
        const link = ev.target.closest("[data-page]");
        if (!link) return;
        ev.preventDefault();
        const raw = link.getAttribute("data-page");
        loadPage(raw);
    });

    // handle history navigation
    window.addEventListener("popstate", (ev) => {
        const page = (ev.state && ev.state.page) ? norm(ev.state.page) : norm(location.hash.replace("#", "")) || "huntrix";
        loadPage(page);
    });

    // initial load: try hash or default to huntrix
    const init = norm(location.hash.replace("#", "")) || "huntrix";
    loadPage(init);
});
