// Customer navigation only. Product/category IDs and ordering contracts remain unchanged.
export const mainDepartments=['products','coffee','restaurant','wholesale','homemarket','electronics','auto'];
export const groceryDepartments=['produce','freshmeat','dairymarket','charcuterie','bakery','pantrymarket','coffee','sweets','beverages','belarus'];
export const departmentChildren={
 products:groceryDepartments,
 produce:['vegetables','fruit','herbs','berries'],
 freshmeat:['meat','trout','frozen'],
 dairymarket:['dairy','eggs'],
 charcuterie:['deli','basturma'],
 bakery:['bread','cakes'],
 pantrymarket:['grains','pantry','nuts','dried','market','preserves'],
 beverages:['drinks','alcohol'],
 homemarket:['household','perfume'],
 electronics:['phones','tablets','keypad']
};
export const combinedCategories={
 produce:['fruit','vegetables','herbs','berries'],
 freshmeat:['meat','trout','frozen'],
 dairymarket:['dairy','eggs'],
 charcuterie:['deli','basturma'],
 bakery:['bread','cakes'],
 pantrymarket:['grains','pantry','nuts','dried','market','preserves'],
 beverages:['drinks','alcohol'],
 homemarket:['household','perfume'],
 electronics:['phones','tablets','keypad']
};
combinedCategories.products=[...groceryDepartments.flatMap(k=>combinedCategories[k]||[k])];
export const scopeLabel={
 ru:{products:'Продукты',coffee:'Кофе',restaurant:'Ресторан',vypechka:'Пицца, хачапури, ламаджо',wholesale:'Опт',homemarket:'Дом и уход',electronics:'Телефоны и планшеты',auto:'Автотовары',produce:'Овощи, фрукты и зелень',freshmeat:'Мясо, рыба и заморозка',dairymarket:'Сыры, молочное и яйца',charcuterie:'Колбасы и бастурма',bakery:'Хлеб и выпечка',pantrymarket:'Бакалея, орехи и сухофрукты',sweets:'Сладости',beverages:'Напитки',belarus:'Белорусские продукты',eggs:'Яйца',herbs:'Зелень',berries:'Ягоды',trout:'Форель',pantry:'Мука, масло и бакалея',preserves:'Соленья и консервация',dried:'Сухофрукты',nuts:'Орехи и семечки'},
 hy:{products:'Մթերք',coffee:'Սուրճ',restaurant:'Ռեստորան',vypechka:'Պիցցա, խաչապուրի, լահմաջո',wholesale:'Մեծածախ',homemarket:'Տուն և խնամք',electronics:'Հեռախոսներ և պլանշետներ',auto:'Ավտոապրանքներ',produce:'Բանջարեղեն, միրգ և կանաչի',freshmeat:'Միս, ձուկ և սառեցված մթերք',dairymarket:'Պանիր, կաթնամթերք և ձու',charcuterie:'Երշիկ և բաստուրմա',bakery:'Հաց և թխվածք',pantrymarket:'Մթերք, ընկույզ և չիր',sweets:'Քաղցրավենիք',beverages:'Ըմպելիքներ',belarus:'Բելառուսական մթերք',eggs:'Ձու',herbs:'Կանաչի',berries:'Հատապտուղներ',trout:'Իշխան',pantry:'Ալյուր, ձեթ և մթերք',preserves:'Թթու և պահածոներ',dried:'Չիր',nuts:'Ընկույզ և սերմեր'},
 ka:{products:'პროდუქტები',coffee:'ყავა',restaurant:'რესტორანი',vypechka:'პიცა, ხაჭაპური, ლაჰმაჯო',wholesale:'საბითუმო',homemarket:'სახლი და მოვლა',electronics:'ტელეფონები და პლანშეტები',auto:'ავტოსაქონელი',produce:'ბოსტნეული, ხილი და მწვანილი',freshmeat:'ხორცი, თევზი და გაყინული პროდუქტი',dairymarket:'ყველი, რძის პროდუქტი და კვერცხი',charcuterie:'ძეხვეული და ბასტურმა',bakery:'პური და ცომეული',pantrymarket:'ბაკალეა, თხილეული და ჩირი',sweets:'ტკბილეული',beverages:'სასმელები',belarus:'ბელარუსული პროდუქტები',eggs:'კვერცხი',herbs:'მწვანილი',berries:'კენკრა',trout:'კალმახი',pantry:'ფქვილი, ზეთი და ბაკალეა',preserves:'მწნილები და კონსერვები',dried:'ჩირი',nuts:'თხილეული და თესლი'}
};
export const navCopy={
 ru:{allProducts:'Все продукты',allSection:'Все товары раздела',choose:'Выберите отдел',help:'Выберите отдел или покажите весь ассортимент',services:'Подарки и забота о близких',allCatalog:'Весь каталог'},
 hy:{allProducts:'Բոլոր մթերքները',allSection:'Բաժնի բոլոր ապրանքները',choose:'Ընտրեք բաժինը',help:'Ընտրեք բաժին կամ դիտեք ամբողջ տեսականին',services:'Նվերներ և հոգատարություն',allCatalog:'Ամբողջ տեսականին'},
 ka:{allProducts:'ყველა პროდუქტი',allSection:'განყოფილების ყველა ნივთი',choose:'აირჩიეთ განყოფილება',help:'აირჩიეთ განყოფილება ან ნახეთ სრული ასორტიმენტი',services:'საჩუქრები და ზრუნვა ახლობლებზე',allCatalog:'სრული კატალოგი'}
};
export const departmentArt={coffee:'coffee-arabica',products:'tomato',restaurant:'restaurants/forel/grill/pork-shashlik',vypechka:'rf-pizza-02',wholesale:'cheese/chechil',homemarket:'artur-hh-160',electronics:'phones/iphone-18-pro-max-glacier',auto:'auto/00380',produce:'apple',freshmeat:'meat',dairymarket:'cheese/chechil',charcuterie:'sausage',bakery:'lavash',pantrymarket:'buckwheat',sweets:'artur-alenka',beverages:'artur-coke-glass',belarus:'artur-smetana-gorki26'};
export const isDepartment=k=>Object.hasOwn(combinedCategories,k);
export const categoriesIn=k=>combinedCategories[k]||null;
export const sectionTitle=(k,l)=>scopeLabel[l]?.[k]||null;
export const commonParent=k=>Object.entries(departmentChildren).find(([parent,children])=>parent!=='products'&&children.includes(k))?.[0]||null;
export const isKnownRoute=(k,groups=[],cats=[])=>k==='all'||k==='home'||k==='vypechka'||mainDepartments.includes(k)||Object.hasOwn(combinedCategories,k)||groups.some(([id,children])=>id===k||children?.includes(k))||cats.some(c=>c.id===k)||Object.values(departmentChildren).some(cs=>cs.includes(k));
