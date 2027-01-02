import {phonePhotos} from './phone-photos.js?v=v2-dec20';
import {restaurantCategoryIds,restaurantPlaceholder}from './restaurants.js';
import {autoCategoryIds,autoPlaceholder}from './auto-parts.js';
import {mediaVersions}from './media-versions.js?v=jan02-chechil';
// Most images are local; two source-hosted photographs retain their original license links.
export const remotePhotos={
 ...Object.fromEntries(Object.entries(phonePhotos).filter(([art])=>!mediaVersions[art])),
 prunes:'https://images.pexels.com/photos/11828235/pexels-photo-11828235.jpeg?auto=compress&cs=tinysrgb&w=600',
 churchkhela:'https://images.pexels.com/photos/37306054/pexels-photo-37306054/free-photo-of-close-up-of-traditional-churchkhela-sweets.jpeg?auto=compress&cs=tinysrgb&w=600'
};
// A product whose photo has not arrived yet shows its section's picture (owner 24.10: Mado items without photos).
export const photoPath=(art,category)=>String(art).startsWith('artur-hh-')&&!mediaVersions[art]?'./household-no-photo.svg':String(art).startsWith('bayazet-')&&!mediaVersions[art]?'./bayazet-no-photo.svg':String(art).startsWith('ws-img:')?'/api/ws/image?id='+encodeURIComponent(String(art).slice(7)):remotePhotos[art]||(!mediaVersions[art]&&categoryArt[category]&&mediaVersions[categoryArt[category]]?photoPath(categoryArt[category]):'./media/'+art+'.jpg'+(mediaVersions[art]?'?v='+mediaVersions[art]:''));
// Department photos a supplier can pick before any product of that kind exists.
export const artLabels={
 cheese:{ru:'Сыр',hy:'Պանիր',ka:'ყველი'},dairy:{ru:'Мацони, молоко',hy:'Մածուն, կաթ',ka:'მაწონი, რძე'},eggs:{ru:'Яйца',hy:'Ձու',ka:'კვერცხი'},bread:{ru:'Хлеб',hy:'Հաց',ka:'პური'},
 meat:{ru:'Мясо',hy:'Միս',ka:'ხორცი'},chicken:{ru:'Курица',hy:'Հավ',ka:'ქათამი'},trout:{ru:'Форель',hy:'Իշխան',ka:'კალმახი'},sausage:{ru:'Бастурма, колбасы',hy:'Բաստուրմա, երշիկ',ka:'ბასტურმა, ძეხვი'},
 pickles:{ru:'Соленья',hy:'Թթու',ka:'მწნილი'},flour:{ru:'Мука, бакалея',hy:'Ալյուր, նպարեղեն',ka:'ფქვილი, ბაკალეა'},drinks:{ru:'Вода, напитки',hy:'Ջուր, ըմպելիքներ',ka:'წყალი, სასმელები'},household:{ru:'Хозтовары',hy:'Տնտեսական ապրանքներ',ka:'სამეურნეო საქონელი'}
};
// Picture for a department that has no products yet (shown with «Скоро»).
export const categoryArt={dairy:'cheese',eggs:'eggs',bread:'bread',meat:'meat',trout:'ws/ph_fish',deli:'sausage',preserves:'pickles',pantry:'flour',coffee:'coffee-arabica',drinks:'drinks',alcohol:'alcohol-generic',sweets:'artur-alenka',belarus:'artur-smetana-gorki26',frozen:'artur-shrimp-vanoni',household:'household',perfume:'ws/ph_perfume',...Object.fromEntries(restaurantCategoryIds.map(c=>[c,restaurantPlaceholder])),...Object.fromEntries(autoCategoryIds.map(c=>[c,autoPlaceholder]))};
// Photos whose licence asks to name the author (CC BY-SA 4.0): the credit sits on the product's own card (owner 24.10: not in the
// footer).
export const photoCredits={'radish-black':'📷 San Juan del Sur · CC BY-SA 4.0','radish-green':'📷 Emőke Dénes · CC BY-SA 4.0','amo-lamb-whole':'📷 Furkan Akkurt · CC BY-SA 4.0'};

// Illustrative commodity photos: real SKU information stays in the product title.
export const illustrativePhotos=new Set(['artur-chicken-super-frango', 'artur-chicken-whole-qualiko', 'artur-chicken-whole-yellow', 'artur-chicken-fillet', 'artur-chicken-legs', 'artur-chicken-wings', 'artur-turkey-whole-stasin', 'artur-turkey-fillet-stasin', 'artur-crayfish-1kg', 'artur-octopus-kg', 'artur-pork-trotters', 'artur-quail-2', 'artur-kiev-cutlets', 'artur-butter-anchor-200', 'artur-butter-eliseevskoe-200', 'artur-butter-ferma-1kg', 'artur-butter-valio-1kg', 'artur-butter-valio-200']);
export const illustrativePhotoLabel=lang=>({ru:"Иллюстрация товара",hy:"Ապրանքի օրինակային պատկեր",ka:"პროდუქტის საილუსტრაციო ფოტო"}[lang]||"Иллюстрация товара");
