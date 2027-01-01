let restaurants = [];
let mapReady = false;
let visibleRestaurants = [];
const markersById = {};
let activePopup = null;
let selectedRestaurantId = null;

fetch('./data/restaurants.json')
    .then(response => response.json())
    .then(data => {
        restaurants = data.map(prepareRestaurant);
        initializeApp();
    })
    .catch(error => {
        console.error('Error loading restaurant data:', error);
        restaurants = [];
        showLoadError();
    });

const ICONS = {
    star: '<svg class="icon" viewBox="0 0 22.0527 22.1191"><path d="M4.16109 20.5469C4.56149 20.8594 5.0693 20.752 5.67477 20.3125L10.8408 16.5137L16.0166 20.3125C16.622 20.752 17.1201 20.8594 17.5302 20.5469C17.9306 20.2441 18.0185 19.7461 17.7744 19.0332L15.7334 12.959L20.9482 9.20898C21.5537 8.7793 21.7978 8.33008 21.6416 7.8418C21.4853 7.37305 21.0263 7.14844 20.2744 7.14844L13.8779 7.14844L11.9345 1.08398C11.7002 0.361328 11.3486 0 10.8408 0C10.3427 0 9.99117 0.361328 9.7568 1.08398L7.81344 7.14844L1.41695 7.14844C0.665001 7.14844 0.206017 7.37305 0.0497668 7.8418C-0.116249 8.33008 0.137657 8.7793 0.743126 9.20898L5.95797 12.959L3.91695 19.0332C3.67281 19.7461 3.7607 20.2441 4.16109 20.5469Z"/></svg>',
    map: '<svg class="icon" viewBox="0 0 24 24"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/></svg>'
};

const map = new maplibregl.Map({
    container: 'map',
    style: 'https://tiles.openfreemap.org/styles/positron',
    center: [2.35, 46.6],
    zoom: 5.15,
    attributionControl: true
});

map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');

const restaurantById = {};
const appContainer = document.getElementById('app-container');
const listContainer = document.getElementById('restaurant-list');
const searchInput = document.getElementById('restaurant-search');
const clearButton = document.getElementById('clear-search');
const cuisineFilter = document.getElementById('cuisine-filter');
const starsFilter = document.getElementById('stars-filter');
const clearAllButton = document.getElementById('clear-all-filters');
const resultsCount = document.getElementById('results-count');
const mapEmpty = document.getElementById('map-empty');
const viewToggleButtons = document.querySelectorAll('.view-toggle-button');
const activeFilters = {
    cuisine: '',
    stars: ''
};

function isMobileLayout() {
    return window.matchMedia('(max-width: 768px)').matches;
}

function mapPadding() {
    if (!isMobileLayout()) {
        return { top: 72, right: 72, bottom: 72, left: 72 };
    }

    return { top: 150, right: 28, bottom: 108, left: 28 };
}

function fitMapToRestaurants(items) {
    if (!mapReady || !items.length) return;

    const bounds = new maplibregl.LngLatBounds();
    items.forEach(restaurant => bounds.extend([restaurant.lng, restaurant.lat]));

    map.fitBounds(bounds, {
        padding: mapPadding(),
        maxZoom: items.length === 1 ? 14 : 12,
        duration: 700
    });
}

function markerIconSvg(isStarred) {
    return isStarred
        ? '<svg viewBox="0 0 22.0527 22.1191" aria-hidden="true"><path d="M4.16109 20.5469C4.56149 20.8594 5.0693 20.752 5.67477 20.3125L10.8408 16.5137L16.0166 20.3125C16.622 20.752 17.1201 20.8594 17.5302 20.5469C17.9306 20.2441 18.0185 19.7461 17.7744 19.0332L15.7334 12.959L20.9482 9.20898C21.5537 8.7793 21.7978 8.33008 21.6416 7.8418C21.4853 7.37305 21.0263 7.14844 20.2744 7.14844L13.8779 7.14844L11.9345 1.08398C11.7002 0.361328 11.3486 0 10.8408 0C10.3427 0 9.99117 0.361328 9.7568 1.08398L7.81344 7.14844L1.41695 7.14844C0.665001 7.14844 0.206017 7.37305 0.0497668 7.8418C-0.116249 8.33008 0.137657 8.7793 0.743126 9.20898L5.95797 12.959L3.91695 19.0332C3.67281 19.7461 3.7607 20.2441 4.16109 20.5469Z"/></svg>'
        : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/></svg>';
}

function createMarkerElement(restaurant) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'table-marker';
    button.setAttribute('aria-label', restaurant.name);
    const selectedClass = restaurant.id === selectedRestaurantId ? ' selected' : '';
    button.innerHTML = `<span class="marker-circle${restaurant.stars ? ' starred' : ''}${selectedClass}">${markerIconSvg(Boolean(restaurant.stars))}</span>`;
    return button;
}

function popupHtml(restaurant) {
    const stars = restaurant.stars ? formatStars(restaurant.stars) : 'Sans étoile';
    const rating = restaurant.rating ? `Note ${restaurant.rating}` : 'Non noté';
    const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${restaurant.lat},${restaurant.lng}`;

    return `
        <div class="custom-popup">
            <h3>${escapeHtml(restaurant.name)}</h3>
            <span class="popup-type">${escapeHtml(restaurant.type)}</span>
            <div class="popup-meta">${escapeHtml(stars)} · ${escapeHtml(rating)}</div>
            <div class="popup-address">${escapeHtml(restaurant.address)}</div>
            <a class="popup-link" href="${mapsUrl}" target="_blank" rel="noopener noreferrer">Itinéraire</a>
        </div>
    `;
}

function normalizeSearch(value) {
    return String(value || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();
}

function getStarsLabel(stars) {
    if (!stars) return 'no stars sans etoile';
    return `${stars} michelin etoile starred distinction`;
}

function formatStars(stars) {
    if (stars === '1 Star') return '1 étoile';
    if (stars === '2 Stars') return '2 étoiles';
    if (stars === '3 Stars') return '3 étoiles';
    return stars;
}

function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[char]));
}

function getRestaurantSearchText(restaurant) {
    return normalizeSearch([
        restaurant.name,
        restaurant.address,
        restaurant.type,
        getStarsLabel(restaurant.stars),
        restaurant.rating
    ].filter(Boolean).join(' '));
}

function prepareRestaurant(restaurant, index) {
    return {
        ...restaurant,
        id: `restaurant-${index}`,
        searchText: getRestaurantSearchText(restaurant)
    };
}

function hasActiveFilters() {
    return Boolean(searchInput.value.trim() || activeFilters.cuisine || activeFilters.stars);
}

function updateFilterMeta() {
    if (clearAllButton) {
        clearAllButton.classList.toggle('visible', hasActiveFilters());
    }
}

function updateResultsCount(count) {
    if (!resultsCount) return;
    resultsCount.textContent = count === 1 ? '1 table' : `${count} tables`;
}

function updateChipState(type, value) {
    const group = type === 'cuisine' ? cuisineFilter : starsFilter;
    if (!group) return;

    group.querySelectorAll('.filter-chip').forEach(chip => {
        const isActive = chip.dataset.filterValue === value;
        chip.classList.toggle('active', isActive);
        chip.setAttribute('aria-pressed', String(isActive));
        if (isActive && group.scrollWidth > group.clientWidth) {
            chip.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: 'smooth' });
        }
    });
}

function resetChipScroll() {
    [cuisineFilter, starsFilter].forEach(group => {
        if (group) group.scrollLeft = 0;
    });
}

function setFilter(type, value) {
    activeFilters[type] = value;
    updateChipState(type, value);
    filterList(searchInput.value);
}

function setMobileView(view, options = {}) {
    if (!appContainer || !['map', 'list'].includes(view)) return;

    appContainer.classList.toggle('map-view', view === 'map');
    appContainer.classList.toggle('list-view', view === 'list');

    viewToggleButtons.forEach(button => {
        const isActive = button.dataset.view === view;
        button.classList.toggle('active', isActive);
        button.setAttribute('aria-pressed', String(isActive));
    });

    if (view === 'map') {
        requestAnimationFrame(() => {
            map.resize();
            if (!options.skipFit && visibleRestaurants.length) {
                fitMapToRestaurants(visibleRestaurants);
            }
        });
    }
}

function showLoadError() {
    listContainer.innerHTML = '<div class="empty-state"><p>Impossible de charger les restaurants pour le moment.</p></div>';
    updateResultsCount(0);
    if (clearAllButton) {
        clearAllButton.classList.remove('visible');
    }
}

function clearActiveCards() {
    document.querySelectorAll('.restaurant-card').forEach(card => card.classList.remove('active'));
}

function renderEmptyState() {
    listContainer.innerHTML = `
        <div class="empty-state">
            <p>Aucune table ne correspond à cette recherche.</p>
            <button type="button" id="empty-reset">Réinitialiser les filtres</button>
        </div>
    `;
    const reset = document.getElementById('empty-reset');
    if (reset) {
        reset.addEventListener('click', resetAllFilters);
    }
}

function renderList(items) {
    if (!items.length) {
        renderEmptyState();
        return;
    }

    const fragment = document.createDocumentFragment();

    items.forEach(restaurant => {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = restaurant.stars ? 'restaurant-card starred' : 'restaurant-card';
        card.dataset.restaurantId = restaurant.id;
        restaurantById[restaurant.id] = restaurant;

        const starHtml = restaurant.stars
            ? `<div class="stars-badge">${ICONS.star} ${escapeHtml(formatStars(restaurant.stars))}</div>`
            : '';

        const ratingHtml = restaurant.rating
            ? `<div class="rating-badge">${ICONS.star} ${escapeHtml(restaurant.rating)}</div>`
            : '<div class="rating-badge unrated">Non noté</div>';

        card.innerHTML = `
            <div class="card-header">
                <div class="card-title-block">
                    <h3>${escapeHtml(restaurant.name)}</h3>
                    <div class="cuisine-row">${escapeHtml(restaurant.type)}</div>
                </div>
                <div class="card-badges">
                    ${ratingHtml}
                    ${starHtml}
                </div>
            </div>
            <div class="location-row">
                ${ICONS.map}
                <span>${escapeHtml(restaurant.address)}</span>
            </div>
        `;

        restaurant.element = card;
        fragment.appendChild(card);
    });

    listContainer.innerHTML = '';
    listContainer.appendChild(fragment);
}

function restaurantCollection(items) {
    return {
        type: 'FeatureCollection',
        features: items
            .filter(restaurant => Number.isFinite(restaurant.lat) && Number.isFinite(restaurant.lng))
            .map(restaurant => ({
                type: 'Feature',
                geometry: {
                    type: 'Point',
                    coordinates: [restaurant.lng, restaurant.lat]
                },
                properties: {
                    id: restaurant.id,
                    starred: Boolean(restaurant.stars)
                }
            }))
    };
}

function ensureMapLayers() {
    if (map.getSource('tables')) return;

    map.addSource('tables', {
        type: 'geojson',
        data: restaurantCollection([]),
        cluster: true,
        clusterMaxZoom: 12,
        clusterRadius: 38
    });

    map.addLayer({
        id: 'clusters',
        type: 'circle',
        source: 'tables',
        filter: ['has', 'point_count'],
        paint: {
            'circle-color': '#7c2f2a',
            'circle-radius': ['step', ['get', 'point_count'], 16, 8, 20, 20, 24],
            'circle-stroke-width': 2,
            'circle-stroke-color': '#fffaf6'
        }
    });

    map.addLayer({
        id: 'cluster-count',
        type: 'symbol',
        source: 'tables',
        filter: ['has', 'point_count'],
        layout: {
            'text-field': ['get', 'point_count_abbreviated'],
            'text-size': 12,
            'text-font': ['Noto Sans Regular']
        },
        paint: {
            'text-color': '#fffaf6'
        }
    });

    map.on('click', 'clusters', event => {
        const feature = event.features && event.features[0];
        if (!feature) return;

        const clusterId = feature.properties.cluster_id;
        map.getSource('tables').getClusterExpansionZoom(clusterId).then(zoom => {
            map.easeTo({
                center: feature.geometry.coordinates,
                zoom
            });
        }).catch(() => {});
    });

    map.on('mouseenter', 'clusters', () => {
        map.getCanvas().style.cursor = 'pointer';
    });
    map.on('mouseleave', 'clusters', () => {
        map.getCanvas().style.cursor = '';
    });
}

function clearHtmlMarkers() {
    Object.values(markersById).forEach(marker => marker.remove());
    Object.keys(markersById).forEach(id => delete markersById[id]);
}

function refreshMarkerAppearance(restaurant) {
    const marker = markersById[restaurant.id];
    if (!marker) return;
    const circle = marker.getElement().querySelector('.marker-circle');
    if (!circle) return;
    circle.classList.toggle('selected', restaurant.id === selectedRestaurantId);
}

function ensureRestaurantMarker(restaurant) {
    if (!restaurant || !Number.isFinite(restaurant.lat) || !Number.isFinite(restaurant.lng)) return;

    if (!markersById[restaurant.id]) {
        const marker = new maplibregl.Marker({
            element: createMarkerElement(restaurant),
            anchor: 'center'
        }).setLngLat([restaurant.lng, restaurant.lat]);

        marker.getElement().addEventListener('click', event => {
            event.stopPropagation();
            selectRestaurant(restaurant, { fly: false, openPopup: true });
        });

        marker.addTo(map);
        markersById[restaurant.id] = marker;
    }

    refreshMarkerAppearance(restaurant);
}

function syncUnclusteredMarkers() {
    if (!mapReady || !map.getSource('tables')) return;

    const features = map.querySourceFeatures('tables', {
        filter: ['!', ['has', 'point_count']]
    });
    const visibleIds = new Set();

    features.forEach(feature => {
        const id = feature.properties.id;
        if (!id || visibleIds.has(id)) return;
        visibleIds.add(id);

        const restaurant = restaurantById[id] || restaurants.find(item => item.id === id);
        if (restaurant) ensureRestaurantMarker(restaurant);
    });

    if (selectedRestaurantId) {
        const selected = restaurantById[selectedRestaurantId] || restaurants.find(item => item.id === selectedRestaurantId);
        if (selected) {
            visibleIds.add(selected.id);
            ensureRestaurantMarker(selected);
        }
    }

    Object.keys(markersById).forEach(id => {
        if (!visibleIds.has(id)) {
            markersById[id].remove();
            delete markersById[id];
        } else {
            const restaurant = restaurantById[id];
            if (restaurant) refreshMarkerAppearance(restaurant);
        }
    });
}

function updateMapData(items) {
    visibleRestaurants = items.filter(restaurant => Number.isFinite(restaurant.lat) && Number.isFinite(restaurant.lng));
    if (mapEmpty) {
        mapEmpty.hidden = visibleRestaurants.length > 0;
    }

    if (!mapReady) return;

    ensureMapLayers();
    map.getSource('tables').setData(restaurantCollection(visibleRestaurants));
    clearHtmlMarkers();
    map.once('idle', syncUnclusteredMarkers);
}

function openRestaurantPopup(restaurant) {
    if (activePopup) {
        activePopup.remove();
        activePopup = null;
    }

    activePopup = new maplibregl.Popup({
        closeButton: false,
        offset: 24,
        maxWidth: '280px'
    })
        .setLngLat([restaurant.lng, restaurant.lat])
        .setHTML(popupHtml(restaurant))
        .addTo(map);
}

function selectRestaurant(restaurant, options = {}) {
    const { fly = true, openPopup = true } = options;
    if (!restaurant) return;

    selectedRestaurantId = restaurant.id;
    clearActiveCards();
    if (restaurant.element) {
        restaurant.element.classList.add('active');
        restaurant.element.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    if (isMobileLayout()) {
        setMobileView('map', { skipFit: true });
    }

    const reveal = () => {
        syncUnclusteredMarkers();
        ensureRestaurantMarker(restaurant);
        if (openPopup) openRestaurantPopup(restaurant);
    };

    if (fly) {
        map.flyTo({
            center: [restaurant.lng, restaurant.lat],
            zoom: Math.max(map.getZoom(), 14),
            duration: 900
        });
        map.once('idle', reveal);
    } else {
        reveal();
    }
}

function generateLocalBusinessSchema() {
    const topRestaurants = restaurants.slice(0, 10);

    const graph = topRestaurants.map(restaurant => {
        const addressParts = restaurant.address.split(',');
        const schema = {
            "@context": "https://schema.org",
            "@type": "Restaurant",
            "name": restaurant.name,
            "address": {
                "@type": "PostalAddress",
                "streetAddress": addressParts[0],
                "addressLocality": addressParts[addressParts.length - 1].trim(),
                "addressCountry": "FR"
            },
            "geo": {
                "@type": "GeoCoordinates",
                "latitude": restaurant.lat,
                "longitude": restaurant.lng
            },
            "servesCuisine": restaurant.type
        };

        if (restaurant.rating) {
            schema.aggregateRating = {
                "@type": "AggregateRating",
                "ratingValue": restaurant.rating,
                "bestRating": "5"
            };
        }

        return schema;
    });

    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify({
        "@context": "https://schema.org",
        "@graph": graph
    });
    document.head.appendChild(script);
}

function initializeFilters() {
    if (!restaurants.length) return;

    const cuisineTypes = [...new Set(restaurants.map(r => r.type))].sort();
    const fragment = document.createDocumentFragment();

    cuisineTypes.forEach(type => {
        const button = document.createElement('button');
        button.className = 'filter-chip';
        button.type = 'button';
        button.dataset.filterType = 'cuisine';
        button.dataset.filterValue = type;
        button.textContent = type;
        button.setAttribute('aria-pressed', 'false');
        fragment.appendChild(button);
    });

    cuisineFilter.appendChild(fragment);
    updateChipState('cuisine', activeFilters.cuisine);
    updateChipState('stars', activeFilters.stars);
}

function restaurantMatches(restaurant, term) {
    const normalizedTerm = normalizeSearch(term);
    const matchesSearch = !normalizedTerm || restaurant.searchText.includes(normalizedTerm);
    const matchesCuisine = !activeFilters.cuisine || activeFilters.cuisine === restaurant.type;
    const matchesStars = !activeFilters.stars ||
        (activeFilters.stars === 'starred' && Boolean(restaurant.stars)) ||
        (activeFilters.stars === 'null' && !restaurant.stars) ||
        activeFilters.stars === restaurant.stars;

    return matchesSearch && matchesCuisine && matchesStars;
}

function filterList(term) {
    const visible = restaurants.filter(restaurant => restaurantMatches(restaurant, term));

    renderList(visible);
    visible.forEach(restaurant => {
        restaurantById[restaurant.id] = restaurant;
    });
    updateMapData(visible);
    updateResultsCount(visible.length);
    updateFilterMeta();
    clearActiveCards();
    selectedRestaurantId = null;

    if (activePopup) {
        activePopup.remove();
        activePopup = null;
    }

    if (visible.length) {
        fitMapToRestaurants(visible);
    }
}

function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

const handleSearch = debounce((e) => {
    clearButton.style.display = e.target.value.trim().length > 0 ? 'flex' : 'none';
    filterList(e.target.value);
}, 150);

function resetAllFilters() {
    searchInput.value = '';
    clearButton.style.display = 'none';
    activeFilters.cuisine = '';
    activeFilters.stars = '';
    updateChipState('cuisine', '');
    updateChipState('stars', '');
    resetChipScroll();
    filterList('');
}

function initEventListeners() {
    searchInput.addEventListener('input', handleSearch);

    listContainer.addEventListener('click', event => {
        const card = event.target.closest('.restaurant-card');
        if (!card) return;

        const restaurant = restaurantById[card.dataset.restaurantId];
        selectRestaurant(restaurant, { fly: true, openPopup: true });
    });

    clearButton.addEventListener('click', () => {
        searchInput.value = '';
        clearButton.style.display = 'none';
        filterList(searchInput.value);
        searchInput.focus();
    });

    document.querySelectorAll('.chip-row').forEach(group => {
        group.addEventListener('click', event => {
            const chip = event.target.closest('.filter-chip');
            if (!chip) return;
            setFilter(chip.dataset.filterType, chip.dataset.filterValue);
        });
    });

    viewToggleButtons.forEach(button => {
        button.addEventListener('click', () => {
            setMobileView(button.dataset.view);
        });
    });

    clearAllButton.addEventListener('click', resetAllFilters);

    window.addEventListener('load', () => {
        map.resize();
    });

    window.addEventListener('resize', debounce(() => {
        if (!isMobileLayout()) {
            appContainer.classList.remove('map-view', 'list-view');
        } else if (!appContainer.classList.contains('map-view') && !appContainer.classList.contains('list-view')) {
            setMobileView('list');
        }

        map.resize();
        if (visibleRestaurants.length) {
            fitMapToRestaurants(visibleRestaurants);
        }
    }, 200));

    map.on('moveend', syncUnclusteredMarkers);
    map.on('zoomend', syncUnclusteredMarkers);
    map.on('idle', syncUnclusteredMarkers);
}

function initializeApp() {
    initializeFilters();
    restaurants.forEach(restaurant => {
        restaurantById[restaurant.id] = restaurant;
    });
    renderList(restaurants);
    visibleRestaurants = restaurants.filter(restaurant => Number.isFinite(restaurant.lat) && Number.isFinite(restaurant.lng));
    updateResultsCount(visibleRestaurants.length);
    initEventListeners();

    const startMap = () => {
        mapReady = true;
        ensureMapLayers();
        updateMapData(visibleRestaurants);
        fitMapToRestaurants(visibleRestaurants);
        map.resize();
    };

    if (map.loaded()) {
        startMap();
    } else {
        map.on('load', startMap);
    }

    if (isMobileLayout()) {
        const initialView = new URLSearchParams(window.location.search).get('view') === 'map' ? 'map' : 'list';
        setMobileView(initialView);
    }

    const query = new URLSearchParams(window.location.search).get('q');
    if (query) {
        searchInput.value = query;
        clearButton.style.display = 'flex';
        filterList(query);
    }

    updateFilterMeta();
    generateLocalBusinessSchema();
}
