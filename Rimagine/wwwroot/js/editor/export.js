// Helpers for Export, Compare and Save preview.
// The drawing itself happens in editor.js; here are the small tools around it.

export const EXPORT = {
    caption: "Preview",       // the text burned into every exported or shared picture
    captionOpacity: 0.6,      // about 60% (manual)
    captionSize: 0.022,       // the text height, as a fraction of the photo width
    jpegQuality: 0.92,        // the downloaded picture (manual)
    resultMaxSide: 1536,      // the preview for the share page: the long side is at most this (manual)
    resultQuality: 0.9
};

// The "Preview" text, bottom right, in PHOTO pixels
export function makeCaption(photoWidth, photoHeight) {
    const size = Math.max(14, Math.round(photoWidth * EXPORT.captionSize));
    const margin = Math.round(size * 0.8);

    return new fabric.Text(EXPORT.caption, {
        left: photoWidth - margin,
        top: photoHeight - margin,
        originX: "right",
        originY: "bottom",
        fontFamily: "Arial, Helvetica, sans-serif",
        fontSize: size,
        fontWeight: "600",
        fill: "#ffffff",
        opacity: EXPORT.captionOpacity,
        // a thin dark shadow keeps the white text readable on a bright car
        shadow: new fabric.Shadow({
            color: "rgba(0, 0, 0, 0.6)",
            blur: Math.max(2, Math.round(size * 0.15)),
            offsetX: 0,
            offsetY: 1,
            nonScaling: true
        }),
        selectable: false,
        evented: false
    });
}

// A smaller copy of a canvas: the long side is at most maxSide. It never enlarges.
export function scaledCopy(source, maxSide) {
    const scale = Math.min(1, maxSide / Math.max(source.width, source.height));

    const copy = document.createElement("canvas");
    copy.width = Math.max(1, Math.round(source.width * scale));
    copy.height = Math.max(1, Math.round(source.height * scale));

    const ctx = copy.getContext("2d");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(source, 0, 0, copy.width, copy.height);
    return copy;
}

// A canvas as a file (a Blob). Returns a Promise.
export function canvasToBlob(canvas, type, quality) {
    return new Promise(function (resolve, reject) {
        canvas.toBlob(function (blob) {
            if (blob) {
                resolve(blob);
            } else {
                reject(new Error("The image could not be created."));
            }
        }, type, quality);
    });
}

// Starts a download in the browser (a link with the "download" attribute, as the manual says)
export function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();

    // give the browser time to start the download, then free the memory
    setTimeout(function () {
        URL.revokeObjectURL(url);
    }, 10000);
}