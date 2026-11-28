/* ==========================================================================
   Body Scent — script.js (ใช้ร่วมกันทุกหน้า)
   - ทุกหน้า : เมนูมือถือ
   - product.html : แสดงสินค้า + กรองตาม mood
   - order.html   : เติมฟอร์มจาก URL + ส่งออเดอร์ไป Apps Script
   - admin.html   : ดึง CSV จาก Google Sheets มาแสดงเป็นตาราง
   สคริปต์ตรวจหา element ของแต่ละหน้าเอง หน้าไหนไม่มี element ก็ข้ามส่วนนั้น
   ========================================================================== */

(function () {
  "use strict";

  /* ---------- Config ---------- */
  var PRODUCTS_URL = "products.json";
  var SHEET_CSV_URL =
    "https://docs.google.com/spreadsheets/d/e/2PACX-1vTyEii3NhtAoyPzXfip8TrbGFNOuZBZbMlfO9kD5Y1gIOGUqyUQvO1_toQbOeDLPFJThZk6jnJCAETk/pub?gid=0&single=true&output=csv";

  var MOODS = [
    { key: "all", label: "ทั้งหมด" },
    { key: "fresh", label: "Fresh" },
    { key: "sweet", label: "Sweet" },
    { key: "confident", label: "Confident" },
    { key: "romance", label: "Romance" }
  ];

  var TYPE_LABEL = { spray: "น้ำหอมฉีดตัว", rollon: "โรลออน" };

  /* ---------- Helpers ---------- */

  // สร้าง element แบบปลอดภัย (ใช้ textContent ไม่ใช้ innerHTML)
  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (key) {
        if (key === "text") node.textContent = attrs[key];
        else if (key === "class") node.className = attrs[key];
        else node.setAttribute(key, attrs[key]);
      });
    }
    (children || []).forEach(function (child) {
      if (child) node.appendChild(child);
    });
    return node;
  }

  function formatNumber(value) {
    return Number(value).toLocaleString("th-TH");
  }

  function getParam(name) {
    return new URLSearchParams(window.location.search).get(name);
  }

  /* ---------- ทุกหน้า: เมนูมือถือ ---------- */
  function initNavToggle() {
    var toggle = document.querySelector(".nav-toggle");
    var nav = document.querySelector(".nav");
    if (!toggle || !nav) return;

    toggle.setAttribute("aria-expanded", "false");
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }

  /* ==========================================================================
     1) product.html
     ========================================================================== */
  function initProductPage() {
    var filterBar = document.getElementById("filter-bar");
    var list = document.getElementById("product-list");
    if (!filterBar || !list) return;

    var products = [];
    var currentMood = "all";

    // อ่าน ?mood=xxx (ถ้าค่าไม่ถูกต้องให้ใช้ "ทั้งหมด")
    var paramMood = (getParam("mood") || "").toLowerCase();
    if (MOODS.some(function (m) { return m.key === paramMood; })) {
      currentMood = paramMood;
    }

    function itemNameFor(product) {
      return product.size ? product.name + " " + product.size : product.name;
    }

    function orderUrlFor(product) {
      return (
        "order.html?item=" + encodeURIComponent(itemNameFor(product)) +
        "&price=" + encodeURIComponent(product.price)
      );
    }

    function buildCard(product) {
      var media = el("div", { class: "card__media" }, [
        el("img", {
          src: product.image,
          alt: product.name,
          loading: "lazy"
        })
      ]);

      var moodLabel = el("span", { class: "mood-label card__mood" }, [
        el("span", { class: "mood-dot", "aria-hidden": "true" }),
        el("span", { text: product.mood.charAt(0).toUpperCase() + product.mood.slice(1) })
      ]);

      // ไซส์ (ถ้าไม่มีไซส์ เช่นโรลออน ให้แสดงประเภทสินค้าแทน)
      var metaText = product.size || TYPE_LABEL[product.type] || "";

      var price = el("span", { class: "price" }, [
        document.createTextNode(formatNumber(product.price)),
        el("small", { text: "บาท" })
      ]);

      var buy = el("a", {
        class: "btn btn--small",
        href: orderUrlFor(product),
        text: "สั่งซื้อ"
      });

      var body = el("div", { class: "card__body" }, [
        moodLabel,
        el("h3", { class: "card__title", text: product.name }),
        el("p", { class: "card__meta", text: metaText }),
        el("div", { class: "card__foot" }, [price, buy])
      ]);

      var card = el("article", { class: "card", "data-mood": product.mood }, [media, body]);
      return card;
    }

    function renderList() {
      list.textContent = "";

      var visible = products.filter(function (p) {
        return currentMood === "all" || p.mood === currentMood;
      });

      if (visible.length === 0) {
        list.appendChild(el("p", { class: "text-muted", text: "ยังไม่มีสินค้าในหมวดนี้" }));
        return;
      }

      var grid = el("div", { class: "product-grid" });
      visible.forEach(function (p) { grid.appendChild(buildCard(p)); });
      list.appendChild(grid);
    }

    function updateFilterState() {
      Array.prototype.forEach.call(filterBar.querySelectorAll(".filter__btn"), function (btn) {
        var active = btn.getAttribute("data-filter") === currentMood;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-pressed", active ? "true" : "false");
      });
    }

    function syncUrl() {
      // อัปเดต ?mood= ใน URL เพื่อให้แชร์ลิงก์ได้ (ข้ามไปถ้าเบราว์เซอร์ไม่อนุญาต)
      try {
        var url = new URL(window.location.href);
        if (currentMood === "all") url.searchParams.delete("mood");
        else url.searchParams.set("mood", currentMood);
        window.history.replaceState(null, "", url);
      } catch (e) { /* ไม่ต้องทำอะไร */ }
    }

    function buildFilterBar() {
      filterBar.textContent = "";
      MOODS.forEach(function (m) {
        var attrs = { type: "button", class: "filter__btn", "data-filter": m.key };
        if (m.key !== "all") attrs["data-mood"] = m.key; // ให้ .mood-dot ใช้สีของ mood นั้น

        var children = [];
        if (m.key !== "all") children.push(el("span", { class: "mood-dot", "aria-hidden": "true" }));
        children.push(el("span", { text: m.label }));

        var btn = el("button", attrs, children);
        btn.addEventListener("click", function () {
          currentMood = m.key;
          updateFilterState();
          renderList();
          syncUrl();
        });
        filterBar.appendChild(btn);
      });
      updateFilterState();
    }

    buildFilterBar();
    list.appendChild(el("p", { class: "text-muted", text: "กำลังโหลดสินค้า..." }));

    fetch(PRODUCTS_URL)
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then(function (data) {
        products = data;
        renderList();
      })
      .catch(function (error) {
        console.error(error);
        list.textContent = "";
        list.appendChild(
          el("p", { class: "text-muted", text: "โหลดรายการสินค้าไม่สำเร็จ กรุณาลองรีเฟรชหน้านี้อีกครั้ง" })
        );
      });
  }

  /* ==========================================================================
     2) order.html
     ========================================================================== */
  function initOrderPage() {
    var form = document.getElementById("orderForm");
    if (!form) return;

    var itemsInput = document.getElementById("items");
    var totalInput = document.getElementById("total");

    // เติมชื่อสินค้าและราคาจาก URL ทันทีที่โหลดหน้า (เติมทั้ง #items และ #total)
    var item = getParam("item");
    var price = getParam("price");
    if (itemsInput && item !== null) itemsInput.value = item;
    if (totalInput && price !== null) totalInput.value = price;

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      if (!form.reportValidity()) return;

      var submitBtn = form.querySelector('[type="submit"]');
      if (submitBtn) submitBtn.disabled = true; // กันกดซ้ำ

      var payload = {
        customerName: document.getElementById("customerName").value.trim(),
        contact: document.getElementById("contact").value.trim(),
        items: document.getElementById("items").value.trim(),
        total: document.getElementById("total").value.trim(),
        note: document.getElementById("note").value.trim()
      };

      fetch('https://script.google.com/macros/s/AKfycbxUxnTjNOKglaqcizp8RA8qiFmR4dK-CIubVnB-7xSNLWuZiTeHNMPJjG0wg8iYvc3A/exec', {
        method: 'POST',
        body: JSON.stringify(payload)
      })
      .then(() => { window.location.href = 'thankyou.html'; })
      .catch(error => {
        console.error(error);
        if (submitBtn) submitBtn.disabled = false;
        alert('เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง');
      });
    });
  }

  /* ==========================================================================
     3) admin.html
     ========================================================================== */

  // parse CSV เอง: รองรับ "ข้อความในเครื่องหมายคำพูด", "" (quote ซ้อน),
  // ขึ้นบรรทัดใหม่ในช่อง, CRLF และ BOM
  function parseCSV(text) {
    if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);

    var rows = [];
    var row = [];
    var field = "";
    var inQuotes = false;

    for (var i = 0; i < text.length; i++) {
      var ch = text[i];

      if (inQuotes) {
        if (ch === '"') {
          if (text[i + 1] === '"') { field += '"'; i++; }
          else inQuotes = false;
        } else {
          field += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        row.push(field);
        field = "";
      } else if (ch === "\n" || ch === "\r") {
        if (ch === "\r" && text[i + 1] === "\n") i++;
        row.push(field);
        rows.push(row);
        row = [];
        field = "";
      } else {
        field += ch;
      }
    }

    // แถวสุดท้าย (กรณีไฟล์ไม่ลงท้ายด้วยขึ้นบรรทัดใหม่)
    if (field !== "" || row.length > 0) {
      row.push(field);
      rows.push(row);
    }
    return rows;
  }

  function initAdminPage() {
    var tbody = document.querySelector("#ordersTable tbody");
    if (!tbody) return;

    var COLUMNS = 6; // วันเวลา, ชื่อลูกค้า, เบอร์โทร/Line, รายการสินค้า, จำนวนเงินรวม, หมายเหตุ

    function showMessage(text) {
      tbody.textContent = "";
      var td = el("td", { colspan: String(COLUMNS), text: text });
      tbody.appendChild(el("tr", null, [td]));
    }

    function renderRows(rows) {
      tbody.textContent = "";
      rows.forEach(function (cells) {
        var tr = document.createElement("tr");
        for (var c = 0; c < COLUMNS; c++) {
          var value = (cells[c] || "").trim();

          // คอลัมน์ยอดเงิน (ลำดับที่ 5): ถ้าเป็นตัวเลขให้คั่นหลักพัน
          if (c === 4 && value !== "" && !isNaN(Number(value))) {
            value = formatNumber(value);
          }
          tr.appendChild(el("td", { text: value }));
        }
        tbody.appendChild(tr);
      });
    }

    showMessage("กำลังโหลดข้อมูล...");

    fetch(SHEET_CSV_URL, { cache: "no-store" })
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.text();
      })
      .then(function (text) {
        var rows = parseCSV(text);

        rows.shift(); // ตัดแถวหัวตาราง
        rows = rows.filter(function (cells) {
          return cells.some(function (cell) { return cell.trim() !== ""; }); // ตัดแถวว่าง
        });

        if (rows.length === 0) {
          showMessage("ยังไม่มีรายการสั่งซื้อ");
          return;
        }

        // ชีตเพิ่มแถวใหม่ต่อท้ายเสมอ จึงกลับลำดับเพื่อให้ล่าสุดขึ้นก่อน
        rows.reverse();
        renderRows(rows);
      })
      .catch(function (error) {
        console.error(error);
        showMessage("โหลดข้อมูลไม่สำเร็จ กรุณาลองรีเฟรชหน้านี้อีกครั้ง");
      });
  }

  /* ---------- Init ---------- */
  document.addEventListener("DOMContentLoaded", function () {
    initNavToggle();
    initProductPage();
    initOrderPage();
    initAdminPage();
  });
})();
