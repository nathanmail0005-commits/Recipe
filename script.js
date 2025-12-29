/* script.js — Recipe Finder
 * - Listens for search actions (button click / Enter)
 * - Fetches from TheMealDB API
 * - Renders recipe cards into #recipeContainer
 * - Adds simple fade-in animation for cards
 */

document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('searchForm');
  const input = document.getElementById('searchInput');
  const container = document.getElementById('recipeContainer');
  const button = form.querySelector('.search-button');
  const randomBtn = document.getElementById('randomBtn');

  // Detail panel elements
  const detailPanel = document.getElementById('detailPanel');
  const detailImage = document.getElementById('detailImage');
  const detailTitle = document.getElementById('detailTitle');
  const detailMeta = document.getElementById('detailMeta');
  const detailIngredients = document.getElementById('detailIngredients');
  const detailSteps = document.getElementById('detailSteps');
  const detailCategory = document.getElementById('detailCategory');
  const panelClose = detailPanel && detailPanel.querySelector('.panel-close');
  const panelOverlay = document.getElementById('panelOverlay');

  // Handle form submit (Enter key) and button click
  form.addEventListener('submit', handleSearch);
  button.addEventListener('click', (e) => { e.preventDefault(); handleSearch(); });

  // Random recipe button
  if (randomBtn) {
    randomBtn.addEventListener('click', (e) => { e.preventDefault(); handleRandomRecipe(); });
  }

  // Panel close / overlay handlers
  if (panelClose) panelClose.addEventListener('click', closeDetail);
  if (panelOverlay) panelOverlay.addEventListener('click', closeDetail);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeDetail(); });

  /* Favorites (LocalStorage) */
  const FAV_KEY = 'rf_favorites_v1';
  const favoritesContainer = document.getElementById('favoritesContainer');
  let favorites = loadFavorites();

  function loadFavorites() {
    try { return JSON.parse(localStorage.getItem(FAV_KEY)) || {}; } catch (e) { return {}; }
  }
  function saveFavorites() { localStorage.setItem(FAV_KEY, JSON.stringify(favorites)); }
  function isFavorited(id) { return Boolean(id && favorites[id]); }

  function toggleFavorite(meal, shouldAnimate = true) {
    if (!meal || !meal.idMeal) return;
    const id = meal.idMeal;
    if (favorites[id]) {
      delete favorites[id];
      saveFavorites();
      updateFavUI(id, false);
      renderFavorites();
    } else {
      favorites[id] = {
        idMeal: meal.idMeal,
        strMeal: meal.strMeal,
        strMealThumb: meal.strMealThumb,
        strCategory: meal.strCategory,
        strInstructions: meal.strInstructions
      };
      saveFavorites();
      updateFavUI(id, true, shouldAnimate);
      renderFavorites();
    }
  }

  function updateFavUI(id, state, animate = false) {
    document.querySelectorAll(`.recipe-card[data-id="${id}"]`).forEach(card => {
      const btn = card.querySelector('.fav-btn');
      if (btn) {
        btn.classList.toggle('favorited', state);
        btn.innerHTML = state ? '♥' : '♡';
        btn.setAttribute('aria-pressed', state ? 'true' : 'false');
        if (animate) {
          btn.classList.add('fav-animate');
          setTimeout(() => btn.classList.remove('fav-animate'), 420);
        }
      }
    });
  }

  function renderFavorites() {
    if (!favoritesContainer) return;
    favoritesContainer.innerHTML = '';
    const frag = document.createDocumentFragment();
    Object.values(favorites).forEach(fav => {
      const card = document.createElement('article');
      card.className = 'recipe-card favorite-card';
      card.dataset.id = fav.idMeal;

      const img = document.createElement('img');
      img.className = 'recipe-image';
      img.src = fav.strMealThumb || '';
      img.alt = fav.strMeal || 'Recipe image';
      card.appendChild(img);

      const content = document.createElement('div');
      content.className = 'recipe-card-content recipe-content';

      const title = document.createElement('h3');
      title.className = 'recipe-title';
      title.textContent = fav.strMeal || 'Untitled';

      const desc = document.createElement('p');
      desc.className = 'recipe-desc';
      const txt = (fav.strInstructions || '').replace(/\s+/g, ' ').trim();
      desc.textContent = txt.length > 100 ? txt.slice(0, 100).trim() + '…' : txt;

      content.appendChild(title);
      content.appendChild(desc);

      // favorite remove button
      const rem = document.createElement('button');
      rem.className = 'fav-btn favorited';
      rem.innerHTML = '♥';
      rem.title = 'Remove favorite';
      rem.addEventListener('click', (e) => { e.stopPropagation(); toggleFavorite(fav); });

      card.appendChild(rem);
      card.appendChild(content);

      card.addEventListener('click', () => openDetail(fav));
      frag.appendChild(card);
    });
    favoritesContainer.appendChild(frag);
  }

  // render favorites on load
  renderFavorites();

  async function handleSearch(e) {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();

    const query = input.value.trim();
    if (!query) {
      renderMessage('Please enter a search term.');
      return;
    }

    try {
      renderMessage('Searching...');
      const url = `https://www.themealdb.com/api/json/v1/1/search.php?s=${encodeURIComponent(query)}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error('Network response was not ok');
      const data = await res.json();

      if (!data || !data.meals) {
        renderMessage('No recipes found.');
        return;
      }

      renderRecipes(data.meals);
    } catch (err) {
      console.error(err);
      renderMessage('Something went wrong. Please try again later.');
    }
  }

  // Fetch and render a random recipe
  async function handleRandomRecipe() {
    try {
      renderMessage('Fetching a random recipe...');
      const url = 'https://www.themealdb.com/api/json/v1/1/random.php';
      const res = await fetch(url);
      if (!res.ok) throw new Error('Network response was not ok');
      const data = await res.json();
      if (!data || !data.meals || !data.meals.length) {
        renderMessage('No recipe found.');
        return;
      }

      // data.meals is an array with one random meal
      renderRecipes(data.meals);
      // open the panel for the random meal automatically
      if (data.meals[0]) openDetail(data.meals[0]);
    } catch (err) {
      console.error(err);
      renderMessage('Something went wrong. Please try again later.');
    }
  }

  function clearContainer() {
    container.innerHTML = '';
  }

  function renderMessage(text) {
    clearContainer();
    const p = document.createElement('p');
    p.className = 'no-results';
    p.textContent = text;
    container.appendChild(p);
  }

  function renderRecipes(meals) {
    clearContainer();
    const fragment = document.createDocumentFragment();

    meals.forEach((meal) => {
      // Create card
      const card = document.createElement('article');
      card.className = 'recipe-card';

      // Start invisible for fade-in
      card.style.opacity = '0';
      card.style.transform = 'translateY(8px)';
      card.style.transition = 'opacity .36s ease, transform .36s cubic-bezier(.2,.9,.3,1)';

      // Image
      const img = document.createElement('img');
      img.className = 'recipe-image';
      img.src = meal.strMealThumb || '';
      img.alt = meal.strMeal || 'Recipe image';
      card.appendChild(img);

      // Favorite (heart) button
      const favBtn = document.createElement('button');
      favBtn.className = 'fav-btn';
      const favState = isFavorited(meal.idMeal);
      favBtn.innerHTML = favState ? '♥' : '♡';
      if (favState) favBtn.classList.add('favorited');
      favBtn.title = favState ? 'Remove favorite' : 'Add favorite';
      favBtn.setAttribute('aria-pressed', favState ? 'true' : 'false');
      favBtn.addEventListener('click', (e) => { e.stopPropagation(); toggleFavorite(meal); favBtn.classList.add('fav-animate'); setTimeout(() => favBtn.classList.remove('fav-animate'), 420); });
      card.appendChild(favBtn);

      // ensure card has an id for favorites mapping
      if (meal.idMeal) card.dataset.id = meal.idMeal;

      // Content area
      const content = document.createElement('div');
      content.className = 'recipe-card-content recipe-content'; // keep compatibility with style.css

      const title = document.createElement('h3');
      title.className = 'recipe-title';
      title.textContent = meal.strMeal || 'Untitled';

      const desc = document.createElement('p');
      desc.className = 'recipe-desc';
      const instructions = (meal.strInstructions || '').replace(/\s+/g, ' ').trim();
      desc.textContent = instructions.length > 100 ? instructions.slice(0, 100).trim() + '…' : instructions;

      content.appendChild(title);
      content.appendChild(desc);

      // Category badge overlay (top-right of image)
      if (meal.strCategory) {
        const badge = document.createElement('span');
        badge.className = 'category-badge';
        badge.textContent = meal.strCategory;

        // Category color map (extend as needed)
        const catColors = {
          'Breakfast': '#FB923C',
          'Dessert': '#F472B6',
          'Seafood': '#60A5FA',
          'Beef': '#EF4444',
          'Chicken': '#F59E0B',
          'Vegan': '#10B981',
          'Vegetarian': '#34D399',
          'Pork': '#F97316',
          'Misc': '#9CA3AF'
        };
        const bg = catColors[meal.strCategory] || 'rgba(17,24,39,0.9)';
        badge.style.backgroundColor = bg;

        card.appendChild(badge);
      }

      // make card clickable to open detail panel
      card.appendChild(content);
      card.tabIndex = 0;
      card.setAttribute('role', 'button');
      card.addEventListener('click', () => openDetail(meal));
      card.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') openDetail(meal); });
      fragment.appendChild(card);
    });

    container.appendChild(fragment);

    // Fade-in with a small stagger; animate badges as well
    requestAnimationFrame(() => {
      container.querySelectorAll('.recipe-card').forEach((el, i) => {
        setTimeout(() => {
          el.style.opacity = '1';
          el.style.transform = 'translateY(0)';

          const badge = el.querySelector('.category-badge');
          if (badge) {
            // stagger badge slightly after card
            setTimeout(() => {
              badge.style.opacity = '1';
              badge.style.transform = 'translateY(0) scale(1)';
            }, 80);
          }
        }, i * 40);
      });
    });
  }

  // Populate and open the detail panel for a given meal
  function openDetail(meal) {
    if (!meal) return;

    // fill image and title
    detailImage.src = meal.strMealThumb || '';
    detailImage.alt = meal.strMeal || 'Recipe image';
    detailTitle.textContent = meal.strMeal || 'Untitled';
    detailMeta.textContent = `${meal.strArea || ''} • ${meal.strCategory || ''}`.trim();

    // category badge in panel
    if (meal.strCategory) {
      detailCategory.textContent = meal.strCategory;
      // keep same color mapping as cards; fallback to dark
      const catColors = {
        'Breakfast': '#FB923C',
        'Dessert': '#F472B6',
        'Seafood': '#60A5FA',
        'Beef': '#EF4444',
        'Chicken': '#F59E0B',
        'Vegan': '#10B981',
        'Vegetarian': '#34D399',
        'Pork': '#F97316',
        'Misc': '#9CA3AF'
      };
      detailCategory.style.backgroundColor = catColors[meal.strCategory] || 'rgba(17,24,39,0.9)';
      detailCategory.style.opacity = '1';
      detailCategory.style.transform = 'translateY(0) scale(1)';
    } else {
      detailCategory.textContent = '';
      detailCategory.style.opacity = '0';
    }

    // ingredients
    detailIngredients.innerHTML = '';
    for (let i = 1; i <= 20; i++) {
      const ing = meal[`strIngredient${i}`];
      const measure = meal[`strMeasure${i}`];
      if (ing && ing.trim()) {
        const li = document.createElement('li');
        li.textContent = (measure ? measure + ' ' : '') + ing;
        detailIngredients.appendChild(li);
      }
    }

    // instructions split into paragraphs or steps
    detailSteps.innerHTML = '';
    const raw = (meal.strInstructions || '').trim();
    const parts = raw.split(/\r?\n\s*\r?\n|\.{2,}|\.\s+/).filter(Boolean);
    parts.forEach((p, idx) => {
      const d = document.createElement('details');
      const s = document.createElement('summary');
      s.textContent = `Step ${idx + 1}`;
      const pEl = document.createElement('p');
      pEl.textContent = p.trim();
      d.appendChild(s);
      d.appendChild(pEl);
      detailSteps.appendChild(d);
    });

    // show overlay and floating panel
    if (detailPanel.classList.contains('floating') || window.innerWidth < 1000) {
      detailPanel.classList.add('open');
      panelOverlay.classList.add('open');
      detailPanel.classList.add('floating');
      detailPanel.setAttribute('aria-hidden', 'false');
    } else {
      // on desktop keep panel visible but still highlight (temporary floating state)
      detailPanel.classList.add('floating');
      detailPanel.setAttribute('aria-hidden', 'false');
    }
  }

  // Close detail panel with fade-out animation (wait for transitionend before finalizing)
  function closeDetail() {
    // If already closing, ignore
    if (detailPanel.classList.contains('closing')) return;

    // Start closing animation
    detailPanel.classList.remove('open');
    detailPanel.classList.add('closing');

    panelOverlay.classList.remove('open');
    panelOverlay.classList.add('closing');

    // After transition end, clean up classes and restore persistent layout on large screens
    const finishClose = () => {
      detailPanel.classList.remove('closing');
      panelOverlay.classList.remove('closing');
      panelOverlay.classList.remove('open');
      // allow the panel to return to persistent view on desktop after animation
      if (window.innerWidth >= 1000) detailPanel.classList.remove('floating');
      detailPanel.setAttribute('aria-hidden', 'true');
      panelOverlay.setAttribute('aria-hidden', 'true');

      detailPanel.removeEventListener('transitionend', onPanelEnd);
      panelOverlay.removeEventListener('transitionend', onOverlayEnd);
    };

    let finished = false;
    const onPanelEnd = (e) => { if (e.target === detailPanel && !finished) { finished = true; finishClose(); } };
    const onOverlayEnd = (e) => { if (e.target === panelOverlay && !finished) { finished = true; finishClose(); } };

    detailPanel.addEventListener('transitionend', onPanelEnd);
    panelOverlay.addEventListener('transitionend', onOverlayEnd);

    // Fallback: ensure finish after 500ms in case transitionend doesn't fire
    setTimeout(() => { if (!finished) { finished = true; finishClose(); } }, 600);
  }

});
