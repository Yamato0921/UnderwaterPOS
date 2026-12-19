export type AppRole = 'superadmin' | 'business_admin' | 'cashier' | 'waiter' | 'kitchen';
export type BusinessStatus = 'active' | 'suspended' | 'inactive';
export type EmployeeStatus = 'active' | 'suspended' | 'inactive';
export type OrderStatus = 'received' | 'confirmed' | 'preparing' | 'ready' | 'delivered' | 'paid' | 'cancelled';
export type OrderSource = 'pos' | 'waiter' | 'qr';
export type TableStatus = 'available' | 'occupied' | 'pending_order' | 'preparing' | 'ready' | 'awaiting_payment';
export type PaymentMethod = 'cash' | 'transfer' | 'card' | 'other';
export type CashSessionStatus = 'open' | 'closed';
export type InventoryMovementType = 'entry' | 'exit' | 'purchase' | 'adjustment' | 'waste' | 'return' | 'sale_deduction';
export type PurchaseStatus = 'pending' | 'received' | 'cancelled';
export type ExpenseCategory = 'rent' | 'utilities' | 'payroll' | 'purchases' | 'transport' | 'maintenance' | 'other';

export interface Business {
  id: string;
  name: string;
  slug: string;
  tax_id: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  logo_url: string | null;
  status: BusinessStatus;
  plan: string;
  created_at: string;
}

export interface BusinessSettings {
  business_id: string;
  wifi_ssid: string | null;
  wifi_password: string | null;
  currency: string;
  tax_rate: number;
  receipt_header: string | null;
  receipt_footer: string | null;
  qr_auto_confirm: boolean;
  allow_qr_ordering: boolean;
  deduct_inventory_on_status: OrderStatus;
  low_stock_alert_enabled: boolean;
}

export interface Profile {
  id: string;
  business_id: string | null;
  role: AppRole;
  full_name: string;
  username: string;
  email: string;
  phone: string | null;
  avatar_url: string | null;
  must_change_password: boolean;
  is_active: boolean;
  last_login_at: string | null;
  created_at: string;
}

export interface EmployeeRow {
  id: string;
  business_id: string;
  profile_id: string;
  role: AppRole;
  status: EmployeeStatus;
  can_open_close_cash: boolean;
  hired_at: string | null;
  notes: string | null;
  created_at: string;
  profile?: Profile;
}

export interface Category {
  id: string;
  business_id: string;
  name: string;
  description: string | null;
  sort_order: number;
  is_active: boolean;
}

export interface ProductVariant {
  id: string;
  business_id: string;
  product_id: string;
  name: string;
  price_delta: number;
  cost_delta: number;
  sort_order: number;
  is_active: boolean;
}

export interface ProductAddon {
  id: string;
  business_id: string;
  product_id: string | null;
  name: string;
  price: number;
  estimated_cost: number;
  ingredient_id: string | null;
  ingredient_qty: number;
  is_active: boolean;
}

export interface Product {
  id: string;
  business_id: string;
  category_id: string | null;
  name: string;
  description: string | null;
  image_url: string | null;
  base_price: number;
  estimated_cost: number;
  is_active: boolean;
  is_available: boolean;
  is_featured: boolean;
  out_of_stock_manual: boolean;
  track_recipe_stock: boolean;
  created_at: string;
  variants?: ProductVariant[];
  addons?: ProductAddon[];
  category?: Category;
}

export interface Supplier {
  id: string;
  business_id: string;
  name: string;
  tax_id: string | null;
  contact_name: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  notes: string | null;
  is_active: boolean;
}

export interface Ingredient {
  id: string;
  business_id: string;
  supplier_id: string | null;
  name: string;
  sku: string | null;
  unit: string;
  min_stock: number;
  unit_cost: number;
  is_active: boolean;
  inventory?: { quantity: number; reserved_quantity: number } | { quantity: number; reserved_quantity: number }[];
  supplier?: { name: string } | null;
}

export interface InventoryMovement {
  id: string;
  business_id: string;
  ingredient_id: string;
  movement_type: InventoryMovementType;
  quantity_delta: number;
  previous_stock: number;
  new_stock: number;
  unit_cost: number;
  reference_type: string | null;
  notes: string | null;
  created_at: string;
  ingredient?: { name: string; unit: string };
  creator?: { full_name: string } | null;
}

export interface DiningTable {
  id: string;
  business_id: string;
  table_number: number;
  name: string;
  capacity: number;
  qr_token: string;
  status: TableStatus;
  assigned_waiter_id: string | null;
  current_order_id: string | null;
  opened_at: string | null;
  is_active: boolean;
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string;
  variant_id: string | null;
  product_name: string;
  variant_name: string | null;
  quantity: number;
  unit_price: number;
  unit_cost: number;
  addons_total: number;
  line_total: number;
  notes: string | null;
  addons?: { id: string; addon_name: string; price: number }[];
}

export interface Order {
  id: string;
  business_id: string;
  order_number: number;
  table_id: string | null;
  source: OrderSource;
  status: OrderStatus;
  waiter_id: string | null;
  cashier_id: string | null;
  customer_name: string | null;
  customer_phone: string | null;
  subtotal: number;
  discount_amount: number;
  tax_amount: number;
  total_amount: number;
  notes: string | null;
  waiter_called: boolean;
  bill_requested: boolean;
  stock_deducted: boolean;
  created_at: string;
  updated_at: string;
  items?: OrderItem[];
  table?: { name: string; table_number: number } | null;
}

export interface CashRegister {
  id: string;
  business_id: string;
  name: string;
  is_active: boolean;
}

export interface CashSession {
  id: string;
  business_id: string;
  register_id: string;
  cashier_id: string;
  status: CashSessionStatus;
  opening_amount: number;
  total_sales_cash: number;
  total_sales_other: number;
  total_inflows: number;
  total_outflows: number;
  expected_cash: number;
  counted_cash: number | null;
  difference: number | null;
  notes: string | null;
  opened_at: string;
  closed_at: string | null;
  register?: { name: string };
  cashier?: { full_name: string };
}

export interface Expense {
  id: string;
  business_id: string;
  category: ExpenseCategory;
  description: string;
  amount: number;
  expense_date: string;
  supplier_id: string | null;
  created_at: string;
}

export interface AppNotification {
  id: string;
  business_id: string;
  target_role: AppRole | null;
  title: string;
  message: string;
  type: 'info' | 'warning' | 'success' | 'error';
  reference_type: string | null;
  reference_id: string | null;
  is_read: boolean;
  created_at: string;
}

export interface AuditLog {
  id: string;
  business_id: string | null;
  user_name: string | null;
  user_role: AppRole | null;
  action: string;
  module: string;
  record_id: string | null;
  before_data: Record<string, unknown> | null;
  after_data: Record<string, unknown> | null;
  created_at: string;
}
