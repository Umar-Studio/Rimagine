// Talks to the server. The only file with the save/load calls.

function getToken() {
    const input = document.querySelector('input[name="__RequestVerificationToken"]');
    return input ? input.value : "";
}

export async function saveLayout(saveUrl, designId, layoutJson) {
    try {
        const response = await fetch(saveUrl, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "RequestVerificationToken": getToken()
            },
            body: JSON.stringify({ designId: designId, layoutJson: layoutJson })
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
            }
            return { ok: false, expired: false, error: message };
        }

        return { ok: true };
    } catch (e) {
        return { ok: false, expired: false, error: "No connection to the server." };
    }
}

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