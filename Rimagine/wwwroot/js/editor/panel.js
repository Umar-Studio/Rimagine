document.addEventListener("DOMContentLoaded", function () {
    var menu = document.querySelector(".category-menu");
    var list = document.getElementById("productList");

    // Ask the server for the products of one category and show them
    async function loadCategory(category) {
        list.innerHTML = '<div class="text-muted small p-2">Loading...</div>';

        var url = list.dataset.url + (category ? "?category=" + category : "");

        try {
            var response = await fetch(url);

            // Not logged in any more: the server redirected us to the login page
            if (response.redirected) {
                window.location.reload();
                return;
            }
            if (!response.ok) {
                throw new Error("Server returned " + response.status);
            }

            list.innerHTML = await response.text();
        } catch (error) {
            list.innerHTML = '<div class="text-danger small p-2">Could not load products. Please try again.</div>';
        }
    }

    // 1) Click on a category tab
    menu.addEventListener("click", function (event) {
        var link = event.target.closest("a[data-category]");
        if (!link) {
            return;
        }

        event.preventDefault();

        menu.querySelectorAll(".nav-link").forEach(function (a) {
            a.classList.remove("active");
        });
        link.classList.add("active");

        loadCategory(link.dataset.category);
    });

    // 2) Click on a product (listener sits on the stable parent)
    list.addEventListener("click", function (event) {
        var button = event.target.closest(".product-thumb");
        if (!button) {
            return;
        }

        list.querySelectorAll(".product-thumb").forEach(function (b) {
            b.classList.remove("active");
        });
        button.classList.add("active");

        // Announce the choice. The editor listens; the panel does not know who.
        document.dispatchEvent(new CustomEvent("product:selected", {
            detail: {
                id: Number(button.dataset.id),
                name: button.dataset.name,
                category: Number(button.dataset.category),
                imageUrl: button.dataset.image || null,
                color: button.dataset.color || null,
                tint: button.dataset.tint ? Number(button.dataset.tint) : null
            }
        }));
    });

    // 3) Start with Alloy Wheels
    menu.querySelector('a[data-category="1"]').click();
});