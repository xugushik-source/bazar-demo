// An explicit, scoped catalogue flag. These goods are sourced from a supplier
// after the order; BAZAR has no physical stock quantity to count or reserve.
// This is NOT a generic null-stock override for other catalogue products.
export const supplierStockUnknown=profile=>profile?.supplier_stock_untracked===true;
export const canOrderProduct=product=>!!product&&(supplierStockUnknown(product.profile)||Number(product.available)>0);
export const canOrderQuantity=(product,quantity)=>!!product&&(supplierStockUnknown(product.profile)||quantity<=product.available);
// Coffee availability is confirmed by the owner; keep untracked inventory semantics.
export const showSupplierStockNotice=product=>supplierStockUnknown(product?.profile)&&product?.vendor_id!=='akhalkalaki-ovik-coffee';
export const supplierStockNotice=lang=>({
 ru:'Со склада поставщика. Наличие подтвердим при сборке заказа.',
 hy:'Մատակարարի պահեստից։ Առկայությունը կհաստատենք պատվերը հավաքելիս։',
 ka:'მომწოდებლის საწყობიდან. მარაგს შეკვეთის შეგროვებისას დავადასტურებთ.'
})[lang]||'Со склада поставщика. Наличие подтвердим при сборке заказа.';
