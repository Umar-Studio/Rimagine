// Talks to the server. The only file with the save/load calls.

// The anti-forgery token that the page carries (see @Html.AntiForgeryToken() in Editor.cshtml)
function getToken() {
    const input = document.querySelector('input[name="__RequestVerificationToken"]');
    return input ? input.value : "";
}

// Sends JSON to the server, with the anti-forgery token.
// Returns { ok: true } or { ok: false, expired: true/false, error: "..." }.
// It never throws, so the code that calls it needs only one simple "if".
async function postJson(url, body) {
    try {
        const response = await fetch(url, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "RequestVerificationToken": getToken()
            },
            body: JSON.stringify(body)
        });

        // The login expired: the server sent us to the login page
        if (response.redirected) {
            return { ok: false, expired: true, error: "Your login expired." };
        }

        if (!response.ok) {
            let message = "Server error " + response.status;
            try {
                const data = await response.json();
                if (data.error) {
                    message = data.error;
                }
            } catch (e) {
                // the answer was not JSON; keep the simple message
            }
            return { ok: false, expired: false, error: message };
        }

        return { ok: true };
    } catch (e) {
        return { ok: false, expired: false, error: "No connection to the server." };
    }
}

// Autosave: the layout as text
export function saveLayout(saveUrl, designId, layoutJson) {
    return postJson(saveUrl, { designId: designId, layoutJson: layoutJson });
}

// The finished preview: a JPEG as a data URL
export function saveResult(resultUrl, designId, imageBase64) {
    return postJson(resultUrl, { designId: designId, imageBase64: imageBase64 });
}

// Returns { ok: true, layout: object or null } or { ok: false, expired: true/false }
export async function loadLayout(layoutUrl) {
    try {
        const response = await fetch(layoutUrl);

        if (response.redirected) {
            return { ok: false, expired: true };
        }
        if (response.status === 204) {
            return { ok: true, layout: null }; // nothing saved yet
        }
        if (!response.ok) {
            return { ok: false, expired: false };
        }

        return { ok: true, layout: await response.json() };
    } catch (e) {
        return { ok: false, expired: false };
    }
}