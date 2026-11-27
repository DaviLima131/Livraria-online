export type PaymentMethod =
  | 'Pix'
  | 'Cartão de débito'
  | 'Cartão de crédito';

export type PurchaseOrderItem = {
  title: string;
  quantity: number;
  unitPrice: number;
};

export type PurchaseOrderStatus =
  | 'received'
  | 'separating'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export type DeliveryAddress = {
  street: string;
  number: string;
  complement: string;
  neighborhood: string;
  city: string;
  state: string;
  postalCode: string;
};

export type SavedDeliveryAddress = {
  id: string;
  label: string;
  details: DeliveryAddress;
};

export type PurchaseOrder = {
  id: string;
  customerName: string;
  items: PurchaseOrderItem[];
  deliveryAddress: string;
  deliveryAddressDetails?: DeliveryAddress;
  paymentMethod: PaymentMethod;
  subtotal: number;
  shippingFee: number;
  total: number;
  createdAt: string;
  status: PurchaseOrderStatus;
};

export type NewPurchaseOrder = Omit<
  PurchaseOrder,
  'id' | 'createdAt' | 'status'
>;
