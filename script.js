document.addEventListener("DOMContentLoaded", () => {
  const content = document.getElementById("content");

  // small helper: split rawPage like "chooseKaraoke?mode=videos" -> { page: "chooseKaraoke", params: URLSearchParams }
  function parseRawPage(raw) {
    const s = String(raw || "").trim();
    const [pagePart = "huntrix", qs = ""] = s.split("?");
    return { page: pagePart || "huntrix", params: new URLSearchParams(qs) };
  }

  // load page into <main>
  async function loadPage(rawPage) {
    const { page } = parseRawPage(rawPage);
    console.log("Loading page:", page);

    try {
      const res = await fetch(`/pages/${page}.html`);
      if (!res.ok) throw new Error(`Fetch failed (${res.status})`);
      const html = await res.text();

      content.innerHTML = html;

      // reset scroll to top when page changes
      window.scrollTo({ top: 0, behavior: "instant" });

      // update history (keep simple hash)
      history.pushState({ page }, "", `#${page}`);

      // run any page-specific JS
      runPageScripts(page);
    } catch (err) {
      console.error("loadPage error:", err);
      content.innerHTML = `<section style="padding:24px"><h2>404 - Page not found</h2><p>Could not load <code>${page}</code></p></section>`;
    }
  }

  // decide which page-specific initializers to run
  function runPageScripts(page) {
    const p = String(page || "").toLowerCase();

    if (p === "huntrix") initHuntrixPage();
    if (p === "choosekaraoke" || p === "choosekaraoque" || p === "choosekaraoque-page") initChooseKaraoke(); // tolerate possible naming variants
    if (p === "karaoke") initKaraoke();

    // generic song-card init (handles data-song -> karaoke / data-video-url -> modal)
    initSongCards();
  }

  /* ------------------- HUNTRIX PAGE ------------------- */
  function initHuntrixPage() {
    const imagesContainer = content.querySelector(".imgHuntrixTrio");
    const description = content.querySelector("#huntrixText");
    if (!imagesContainer || !description) {
      console.warn("Huntrix elements not found (images or description).");
      return;
    }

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

    description.style.transition = "opacity 160ms ease";

    imagesContainer.querySelectorAll("img").forEach(i => i.classList.remove("selected-member"));

    // ensure we don't double-bind: remove previous if stored
    if (imagesContainer._huntrixClick) imagesContainer.removeEventListener("click", imagesContainer._huntrixClick);

    function onImageClick(e) {
      const img = e.target.closest("img");
      if (!img || !imagesContainer.contains(img)) return;

      const member = (img.dataset.member || "general").toLowerCase();
      imagesContainer.querySelectorAll("img").forEach(i => i.classList.remove("selected-member"));
      img.classList.add("selected-member");

      description.style.opacity = 0;
      setTimeout(() => {
        description.innerHTML = memberDescriptions[member] || memberDescriptions.general || "<p>No info.</p>";
        description.style.opacity = 1;
      }, 160);
    }

    imagesContainer._huntrixClick = onImageClick;
    imagesContainer.addEventListener("click", onImageClick);

    // Keyboard accessibility
    imagesContainer.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        const focused = document.activeElement;
        if (focused && focused.tagName.toLowerCase() === "img" && imagesContainer.contains(focused)) {
          focused.click();
        }
      }
    });
  }

  /* ------------------- CHOOSE KARAOKE PAGE -------------------
     Handles clicks on song cards in the chooser page: stores session and navigates to karaoke.
  ----------------------------------------------------------- */
  function initChooseKaraoke() {
    const cards = content.querySelectorAll(".song-card[data-song]");
    if (!cards || !cards.length) return;

    // remove previous listeners if any
    cards.forEach(card => {
      if (card._clickHandler) card.removeEventListener("click", card._clickHandler);
      card._clickHandler = () => {
        const song = card.dataset.song;
        if (!song) return;
        sessionStorage.setItem("karaokeSong", song);
        loadPage("karaoke");
      };
      card.addEventListener("click", card._clickHandler);
    });
  }

  /* ------------------- Generic song-card initializer -------------------
     On any page, song-card with data-song -> open karaoke
     If it has data-video-url -> open modal
  ----------------------------------------------------------- */
  function initSongCards() {
    const cards = content.querySelectorAll(".song-card");
    if (!cards || !cards.length) return;

    // modal elements (may not exist on all pages)
    const videoPopup = document.getElementById("video-popup");
    const videoIframe = document.getElementById("video-iframe");
    const closeVideoButton = document.getElementById("close-video");

    cards.forEach(card => {
      // remove duplicate handlers
      if (card._genericHandler) card.removeEventListener("click", card._genericHandler);

      card._genericHandler = (e) => {
        const song = card.dataset.song;
        const videoUrl = card.dataset.videoUrl || card.dataset.videoUrlEmbedded; // support variants

        if (song) {
          // choose -> karaoke flow
          sessionStorage.setItem("karaokeSong", song);
          loadPage("karaoke");
          return;
        }

        if (videoUrl) {
          // open video modal if modal elements exist
          if (!videoPopup || !videoIframe) {
            console.warn("Video popup elements not found in DOM.");
            return;
          }
          // ensure we append autoplay param (if not already)
          const sep = videoUrl.includes("?") ? "&" : "?";
          videoIframe.src = videoUrl + `${sep}autoplay=1`;
          videoPopup.style.display = "flex";
        }
      };

      card.addEventListener("click", card._genericHandler);
    });

    // modal close handlers (guarded)
    if (closeVideoButton && videoPopup && videoIframe) {
      if (!closeVideoButton._handler) {
        closeVideoButton._handler = () => {
          videoPopup.style.display = "none";
          videoIframe.src = "";
        };
        closeVideoButton.addEventListener("click", closeVideoButton._handler);
      }
      if (!videoPopup._handler) {
        videoPopup._handler = (e) => {
          if (e.target === videoPopup) {
            videoPopup.style.display = "none";
            videoIframe.src = "";
          }
        };
        videoPopup.addEventListener("click", videoPopup._handler);
      }
    }
  }

  /* ------------------- KARAOKE PAGE ------------------- */
  async function initKaraoke() {
    const songKey = sessionStorage.getItem("karaokeSong");

    // if user refreshed directly on /#karaoke without selecting, try to infer from hash or default to 'golden'
    // (Optional: you can decide to redirect to chooser instead)
    if (!songKey) {
      console.warn("No song selected for karaoke. Redirecting to chooser.");
      loadPage("chooseKaraoke");
      return;
    }

    // DOM nodes inside the injected karaoke.html
    const titleEl = content.querySelector("#songTitle");
    const coverEl = content.querySelector("#songCover");
    const audioSourceEl = content.querySelector("#songAudioSource");
    const audioTag = content.querySelector("#songAudio");
    const lyricsBox = content.querySelector("#lyricsBox");

    if (!titleEl || !coverEl || !audioSourceEl || !audioTag || !lyricsBox) {
      console.warn("Karaoke DOM elements missing.");
      return;
    }

    try {
      const res = await fetch(`/data/${songKey}.json`);
      if (!res.ok) throw new Error(`Song JSON not found: /data/${songKey}.json`);
      const data = await res.json();

      // Title and group display
      const groupLabel = data.group === "huntrix" ? "HUNTR/X" : (data.group || "").toUpperCase() || "";
      titleEl.textContent = `"${data.title}" — ${groupLabel}`;

      // color class swap (safe)
      if (data.group === "huntrix") {
        titleEl.classList.remove("blue-title");
        titleEl.classList.add("pink-title");
      } else {
        titleEl.classList.remove("pink-title");
        titleEl.classList.add("blue-title");
      }

      // cover
      coverEl.src = data.image || "";
      coverEl.alt = `${data.title} cover`;

      // audio
      audioSourceEl.src = data.audio || "";
      audioTag.load();

      // lyrics: array -> <p> lines
      lyricsBox.style.opacity = 0;
      const htmlLines = Array.isArray(data.lyrics)
        ? data.lyrics.map(line => `<p>${line}</p>`).join("")
        : (typeof data.lyrics === "string" ? data.lyrics.replace(/\n/g, "<br>") : "<p>No lyrics.</p>");

      setTimeout(() => {
        lyricsBox.innerHTML = htmlLines;
        lyricsBox.style.opacity = 1;
      }, 150);

      // reset scrolls
      window.scrollTo({ top: 0, behavior: "instant" });
      lyricsBox.scrollTop = 0;
    } catch (err) {
      console.error("Error loading karaoke JSON:", err);
      if (lyricsBox) lyricsBox.innerHTML = `<p style="color:red">Error loading song data.</p>`;
    }
  }

  /* ------------------- Navigation delegation ------------------- */
  document.addEventListener("click", (ev) => {
    const link = ev.target.closest("[data-page]");
    if (!link) return;
    ev.preventDefault();
    const raw = link.getAttribute("data-page");
    if (!raw) return;
    loadPage(raw);
  });

  /* ------------------- popstate/back handling ------------------- */
  window.addEventListener("popstate", (ev) => {
    const page = (ev.state && ev.state.page) ? ev.state.page : (location.hash.replace(/^#/, "") || "huntrix");
    loadPage(page);
  });

  /* ------------------- initial load ------------------- */
  const initRaw = location.hash.replace(/^#/, "") || "huntrix";
  loadPage(initRaw);
});
