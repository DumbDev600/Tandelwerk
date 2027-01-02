window.TW_CART = (() => {
  const APPS_SCRIPT_URL =
    "https://script.google.com/macros/s/AKfycbzZKc8r3l5fN9vhUZ2G92OuD9-RNr3hpiMGSy8c50AtuQSAta5Jwr5R-EmsQTQpbkpBiw/exec";

  // Clean up legacy localStorage basket keys so localStorage is no longer used for carts
  localStorage.removeItem("tandelwerk_cart");
  localStorage.removeItem("tandelwerk_cart_total");

  let state = { items: [], subtotal: 0, loadedFor: null };

  function getUser() {
    try {
      const raw = localStorage.getItem("tandelwerk_user");
      if (!raw) return null;
      const u = JSON.parse(raw);
      if (!u || !String(u.username || "").trim()) return null;
      return { ...u, username: String(u.username).trim().toLowerCase() };
    } catch {
      return null;
    }
  }

  function computeSubtotal(items) {
    return Number(
      (items || [])
        .reduce((sum, c) => sum + Number(c.price || 0) * Number(c.qty || 0), 0)
        .toFixed(2)
    );
  }

  function syncHeader(items = state.items, subtotal = state.subtotal) {
    const count = (items || []).reduce((sum, c) => sum + Number(c.qty || 0), 0);
    const countEl = document.getElementById("cartCount");
    const costEl = document.getElementById("cartCost");
    if (countEl) countEl.textContent = `${count} ${count === 1 ? "item" : "items"}`;
    if (costEl) costEl.textContent = `$${Number(subtotal || 0).toFixed(2)}`;
  }

  function applyAuthLinks(user) {
    const accountLink = document.getElementById("accountLink");
    const ordersLink = document.getElementById("ordersLink");
    const cartLink = document.getElementById("cartLink");
    if (accountLink) accountLink.href = "signin.html";
    if (!user) {
      if (ordersLink) ordersLink.href = "signin.html";
      if (cartLink) cartLink.href = "signin.html";
    } else {
      if (ordersLink) ordersLink.href = "orders.html";
      if (cartLink) cartLink.href = "checkout.html";
    }
  }

  async function load() {
    const user = getUser();
    applyAuthLinks(user);
    if (!user) {
      state = { items: [], subtotal: 0, loadedFor: null };
      syncHeader([], 0);
      return state;
    }

    const res = await fetch(
      `${APPS_SCRIPT_URL}?action=get_cart&username=${encodeURIComponent(user.username)}`
    );
    const data = await res.json();
    if (data && data.ok) {
      const items = Array.isArray(data.items) ? data.items : [];
      const subtotal = computeSubtotal(items);
      state = { items, subtotal, loadedFor: user.username };
      syncHeader(items, subtotal);
    }
    return state;
  }

  function getItems() {
    return state.items.map((item) => ({
      ...item,
      colors: item.colors ? { ...item.colors } : undefined
    }));
  }

  async function save(items) {
    const user = getUser();
    if (!user) {
      window.location.href = "signin.html";
      return null;
    }

    const cleanItems = Array.isArray(items) ? items : [];
    const subtotal = computeSubtotal(cleanItems);
    state = { items: cleanItems, subtotal, loadedFor: user.username };
    syncHeader(cleanItems, subtotal);

    const res = await fetch(APPS_SCRIPT_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action: "save_cart",
        username: user.username,
        items: cleanItems,
        subtotal
      })
    });
    const data = await res.json();
    if (data && data.ok) {
      const serverItems = Array.isArray(data.items) ? data.items : cleanItems;
      const serverSubtotal = computeSubtotal(serverItems);
      state = { items: serverItems, subtotal: serverSubtotal, loadedFor: user.username };
      syncHeader(serverItems, serverSubtotal);
    }
    return state;
  }

  async function clear() {
    const user = getUser();
    state = { items: [], subtotal: 0, loadedFor: user ? user.username : null };
    syncHeader([], 0);
    if (!user) return state;

    await fetch(APPS_SCRIPT_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action: "clear_cart",
        username: user.username
      })
    });
    return state;
  }

  return { getUser, load, getItems, save, clear, syncHeader, applyAuthLinks, computeSubtotal };
})();
