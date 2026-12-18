// Wholesale sale prices (tetri), not the cost or the final weighed line total.
export const roundOptPrice=minor=>Math.ceil(minor/10)*10;
export const optSalePrice=(cost,markupBps,flat=null)=>roundOptPrice(flat==null?Math.round(cost)*(10000+markupBps)/10000:cost+flat);
