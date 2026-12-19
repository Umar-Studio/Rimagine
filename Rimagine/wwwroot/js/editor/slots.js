// Which products belong to which tool, and the slot-rule helpers.

// Must match Models/Enums/ProductCategory.cs
export const CATEGORY = {
    Wheels: 1,
    Spoiler: 2,
    FrontLip: 3,
    RearLip: 4,
    MirrorCap: 5,
    Decal: 6,
    Tint: 7,
    Wrap: 8
};

// These categories are placed with two clicks
export const TWO_POINT_CATEGORIES = [
    CATEGORY.Spoiler,
    CATEGORY.FrontLip,
    CATEGORY.RearLip,
    CATEGORY.MirrorCap,
    CATEGORY.Decal
];

export const MAX_DECALS = 3;

// These categories are painted with the Area tool, and the item type each one creates.
export const AREA_CATEGORIES = [CATEGORY.Wrap, CATEGORY.Tint];
export const AREA_TYPE_BY_CATEGORY = { [CATEGORY.Wrap]: "wrap", [CATEGORY.Tint]: "tint" };

// This is also the DRAWING ORDER of area items: the wrap first, then the tint on top of it.
export const AREA_TYPES = ["wrap", "tint"];

// All items on the car whose product belongs to the given category.
// (An item stores only productId. The category is looked up in the catalog.)
export function itemsOfCategory(design, catalog, category) {
    return design.items.filter(function (item) {
        const product = catalog.get(item.productId);
        return product !== undefined && product.category === category;
    });
}


export function itemUsesRealism(item, catalog) {
    if (typeof item.harmonize === "boolean") {
        return item.harmonize;
    }

    const product = catalog.get(item.productId);
    return !(product && product.category === CATEGORY.Decal);
}