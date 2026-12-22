// Attach proof to a submitted, payable card-transfer order already saved on this
// device. Keep the customer's order capability out of rendered HTML.
const weightModes=new Set(['WEIGHED','WHOLE_BY_WEIGHT','PREWEIGHED']);
export function canAttachBasketReceipt(order,saved){
  if(!order?.id||saved?.id!==order.id||typeof saved.key!=='string'||!saved.key||
      order.customer?.method!=='transfer'||(!order.customer.prepay_first&&!['card','russia'].includes(order.customer.payment_channel)))return false;
  if(['CANCELLED','AWAITING_APPROVAL'].includes(order.status)||order.proposal||
      ['PAID','REFUND_REVIEW'].includes(order.payment))return false;
  if(!Number.isSafeInteger(order.total)||!Number.isSafeInteger(order.paid)||order.total<=order.paid)return false;
  if(order.customer.prepay_first&&['NEW','CLAIMED','WEIGHING','ASSEMBLING'].includes(order.status)&&!order.actuals&&order.total>order.paid)return true;
  const quotes=order.quotes;
  if(!Array.isArray(quotes)||!quotes.length)return false;
  return !quotes.some(q=>weightModes.has(q.mode))||
    Array.isArray(order.actuals)&&quotes.every(q=>order.actuals.some(a=>a?.line_id===q.line_id));
}
export function basketReceiptHTML(order,saved,{sent,esc,t}){
  if(!canAttachBasketReceipt(order,saved))return '';
  const id=esc(order.id),title=esc(t(sent?'receiptAgain':'receiptAdd'));
  return `<div class="receipt-box" data-basket-card-receipt>${sent?`<p role="status">✓ ${esc(t('receiptWaiting'))}</p>`:''}<button type="button" class="receipt-btn" data-do="basket-receipt-pick" style="width:100%">📎 ${title}</button><input type="file" accept="image/*" data-receipt-order="${id}" data-basket-receipt hidden></div>`;
}
export async function submitBasketReceipt({api,saved,id,image,command}){
  if(saved?.id!==id||!saved.key)throw Error('BASKET_RECEIPT_CLOSED');
  const latest=await api('order/view',{id,key:saved.key});
  if(!canAttachBasketReceipt(latest,saved))throw Error('BASKET_RECEIPT_CLOSED');
  return api('order/receipt',{id,key:saved.key,image,command});
}
