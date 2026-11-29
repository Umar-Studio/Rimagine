document.addEventListener("DOMContentLoaded", function () {
    var input = document.getElementById("photoInput");
    var preview = document.getElementById("photoPreview");
    var emptyText = document.getElementById("photoEmpty");
    var message = document.getElementById("photoMessage");

    var MAX_BYTES = 8 * 1024 * 1024; // 8 MB
    var MIN_WIDTH_REJECT = 600;      // below this the photo is refused
    var MIN_WIDTH_WARN = 1000;       // below this we show a warning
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

    // Forget the chosen file and show the empty box again
    function resetBox() {
        input.value = "";
        preview.removeAttribute("src");
        preview.classList.add("d-none");
        emptyText.classList.remove("d-none");

        if (currentUrl) {
            URL.revokeObjectURL(currentUrl);
            currentUrl = null;
        }
    }

    input.addEventListener("change", function () {
        var file = input.files[0];
        if (!file) {
            return;
        }
        clearMessage();

        if (ALLOWED_TYPES.indexOf(file.type) === -1) {
            showMessage("Please choose a PNG, JPG or WEBP photo.", "danger");
            resetBox();
            return;
        }
        if (file.size > MAX_BYTES) {
            showMessage("The photo is too large. Maximum size is 8 MB.", "danger");
            resetBox();
            return;
        }

        // A temporary local address for the file (it never leaves the computer)
        var url = URL.createObjectURL(file);
        var img = new Image();

        img.onload = function () {
            if (img.naturalWidth < MIN_WIDTH_REJECT) {
                showMessage("The photo is under " + MIN_WIDTH_REJECT + " px wide. Please use a bigger photo.", "danger");
                URL.revokeObjectURL(url);
                resetBox();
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
            if (img.naturalWidth < MIN_WIDTH_WARN) {
                warnings.push("The photo is under " + MIN_WIDTH_WARN + " px wide, so quality may be low.");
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
            resetBox();
        };

        img.src = url;
    });
});