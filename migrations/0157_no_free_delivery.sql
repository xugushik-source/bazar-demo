-- Owner 07.12: no free-delivery threshold and no free first order anywhere.
UPDATE cities SET free_delivery_from=NULL, first_order_free=0;
