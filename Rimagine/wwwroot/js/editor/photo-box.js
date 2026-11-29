document.addEventListener("DOMContentLoaded", function () {
    var input = document.getElementById("photoInput");
    var preview = document.getElementById("photoPreview");
    var emptyText = document.getElementById("photoEmpty");
    var message = document.getElementById("photoMessage");

    var MAX_BYTES = 8 * 1024 * 1024; // 8 MB
    var ALLOWED_TYPES = ["image/png", "image/jpeg", "image/webp"];
    var currentUrl = null;

    function showMessage(text, type) {
        message.className = "alert alert-" + type + " py-2 small";
        message.textContent = text;
    }

    function clearMessage() {
        message.className = "d-none";
        message.textContent = "";
    }

    input.addEventListener("change", function () {
        var file = input.files[0];
        if (!file) {
            return;
        }
        clearMessage();

        if (ALLOWED_TYPES.indexOf(file.type) === -1) {
            showMessage("Please choose a PNG, JPG or WEBP photo.", "danger");
            input.value = "";
            return;
        }
        if (file.size > MAX_BYTES) {
            showMessage("The photo is too large. Maximum size is 8 MB.", "danger");
            input.value = "";
            return;
        }

        // A temporary local address for the file (it never leaves the computer)
        var url = URL.createObjectURL(file);
        var img = new Image();

        img.onload = function () {
            if (img.naturalWidth < 800) {
                showMessage("The photo is under 800 px wide. Please use a bigger photo.", "danger");
                URL.revokeObjectURL(url);
                input.value = "";
                return;
            }

            if (currentUrl) {
                URL.revokeObjectURL(currentUrl); // free the old one
            }
            currentUrl = url;

            preview.src = url;
            preview.classList.remove("d-none");
            emptyText.classList.add("d-none");

            var warnings = [];
            if (img.naturalWidth < 1200) {
                warnings.push("The photo is under 1200 px wide, so quality may be low.");
            }
            if (img.naturalHeight > img.naturalWidth) {
                warnings.push("This is a portrait photo. A landscape photo works best.");
            }
            if (warnings.length > 0) {
                showMessage(warnings.join(" "), "warning");
            }
        };

        img.onerror = function () {
            showMessage("This file could not be read as an image.", "danger");
            URL.revokeObjectURL(url);
            input.value = "";
        };

        img.src = url;
    });
});