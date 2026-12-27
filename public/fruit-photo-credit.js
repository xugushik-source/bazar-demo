// Exact cultivar photographs, licensed references rather than pictures of a supplier's batch.
const credits={
 'amul-fruit-murcott':'Jpbrigand · CC BY 4.0',
 'amul-fruit-clementine':'Rhododendrites · CC BY-SA 4.0',
 'amul-fruit-thompson':'Glane23 · CC BY-SA 3.0'
};
export const fruitPhotoCredit=(art,lang='ru')=>credits[art]?`<p class="photo-credit"><a href="./fruit-photo-credits.html#${art}" target="_blank" rel="noopener noreferrer">${({ru:'Фото',hy:'Լուսանկար',ka:'ფოტო'})[lang]||'Фото'}: ${credits[art]}</a></p>`:'';
