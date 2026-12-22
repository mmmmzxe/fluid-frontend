import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Input } from '@/components/ui/input';
// [EDIT] Import new icons for payment method
import { Package, Truck, CheckCircle, XCircle, User, MapPin, CreditCard, Wallet, Printer, Plus, MessageSquare, DollarSign, ExternalLink, RefreshCw, AlertCircle } from 'lucide-react';
import { Order, productApi, Product, orderApi } from '@/services/adminApi';
import { printInvoice } from '@/utils/printInvoice';
import { normalizeImageUrl } from '@/lib/utils';
import { toast } from 'sonner';

interface OrderDetailsProps {
  order: Order;
  onClose: () => void;
  onStatusUpdate: (order: Order, status: string) => void;
  onCancel: (order: Order) => void;
  onUpdate?: () => void;
}

const OrderDetails: React.FC<OrderDetailsProps> = ({
  order,
  onClose,
  onStatusUpdate,
  onCancel,
  onUpdate,
}) => {
  const [productDetails, setProductDetails] = useState<Record<string, Product>>({});
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [deposit, setDeposit] = useState<number>(order.deposit || 0);
  const [depositInput, setDepositInput] = useState<string>(order.deposit?.toString() || '0');
  const [savingDeposit, setSavingDeposit] = useState(false);
  const [retryingAkkedli, setRetryingAkkedli] = useState(false);
  const [retryingFlextock, setRetryingFlextock] = useState(false);
  const [syncingFlextock, setSyncingFlextock] = useState(false);

  const handleRetryAkkedli = async () => {
    setRetryingAkkedli(true);
    try {
      const res = await orderApi.retryAkkedli(order._id);
      const updatedOrder = (res as any)?.data || res;
      if (updatedOrder?.akkedliSubmission?.status === 'submitted') {
        toast.success(`Submitted to Akkedli: ${updatedOrder.akkedliSubmission.externalOrderId || `EXC-${order._id}`}`);
      } else if (updatedOrder?.akkedliSubmission?.status === 'failed') {
        toast.error(`Akkedli submission failed: ${updatedOrder.akkedliSubmission.lastError || 'Unknown error'}`);
      } else {
        toast.success('Submitted to Akkedli successfully');
      }
      if (onUpdate) onUpdate();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Failed to submit to Akkedli');
    } finally {
      setRetryingAkkedli(false);
    }
  };

  const handleRetryFlextock = async () => {
    setRetryingFlextock(true);
    try {
      const res = await orderApi.retryFlextock(order._id);
      const updatedOrder = (res as any)?.data || res;
      if (updatedOrder?.flextockSubmission?.status === 'submitted') {
        toast.success(`Submitted to Flextock: ${updatedOrder.flextockSubmission.flextockOrderCode || `EXC-${order._id}`}`);
      } else if (updatedOrder?.flextockSubmission?.status === 'failed') {
        toast.error(`Flextock submission failed: ${updatedOrder.flextockSubmission.lastError || 'Unknown error'}`);
      } else {
        toast.success('Submitted to Flextock successfully');
      }
      if (onUpdate) onUpdate();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Failed to submit to Flextock');
    } finally {
      setRetryingFlextock(false);
    }
  };

  const handleSyncFlextock = async () => {
    setSyncingFlextock(true);
    try {
      await orderApi.syncFlextock(order._id);
      toast.success('Flextock status synced successfully');
      if (onUpdate) onUpdate();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Failed to sync with Flextock');
    } finally {
      setSyncingFlextock(false);
    }
  };

  useEffect(() => {
    setDeposit(order.deposit || 0);
    setDepositInput(order.deposit?.toString() || '0');
  }, [order.deposit]);

  // Fetch ALL products once and create a mapping by ID
  useEffect(() => {
    const fetchAllProducts = async () => {
      try {
        setLoadingProducts(true);
        
        // Fetch all products from the API
        const response = await productApi.getAllNoCache();
        const allProducts = response.data || [];
        
        // Create a mapping of productId -> Product
        const productsMap: Record<string, Product> = {};
        allProducts.forEach((product: Product) => {
          productsMap[product._id] = product;
        });
        
        console.log('Fetched all products:', allProducts.length);
        console.log('Products map:', productsMap);
        setProductDetails(productsMap);
      } catch (error) {
        console.error('Error fetching all products:', error);
      } finally {
        setLoadingProducts(false);
      }
    };

    fetchAllProducts();
  }, []); // Only fetch once when component mounts

  // Helper function to get color and size from product variants
  const getVariantInfo = (productId: string, variantId?: string, sizeId?: string) => {
    const product = productDetails[productId];
    if (!product || !product.variants) {
      return { color: null, size: null };
    }

    const variant = product.variants.find(v => v._id === variantId);
    if (!variant) {
      return { color: null, size: null };
    }

    const sizeInfo = variant.size?.find(s => s._id === sizeId);
    
    return {
      color: variant.color || null,
      size: sizeInfo?.size || null,
    };
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending': return 'bg-yellow-100 text-yellow-800';
      case 'pending_deposit': return 'bg-purple-100 text-purple-800 border-purple-300';
      case 'placed': return 'bg-blue-100 text-blue-800';
      case 'on_way': return 'bg-purple-100 text-purple-800';
      case 'delivered': return 'bg-green-100 text-green-800';
      case 'cancelled': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'pending': return <Package className="h-4 w-4" />;
      case 'pending_deposit': return <DollarSign className="h-4 w-4" />;
      case 'placed': return <Package className="h-4 w-4" />;
      case 'on_way': return <Truck className="h-4 w-4" />;
      case 'delivered': return <CheckCircle className="h-4 w-4" />;
      case 'cancelled': return <XCircle className="h-4 w-4" />;
      default: return <Package className="h-4 w-4" />;
    }
  };

  const handleStatusChange = (newStatus: string) => {
    onStatusUpdate(order, newStatus);
  };

  const handleCancel = () => {
    onCancel(order);
  };

  const customerName = order.createdBy?.name || `${order.firstName || ''} ${order.lastName || ''}`.trim();
  const customerEmail = order.createdBy?.email || order.email || '';
  const customerPhone = order.phone || order.createdBy?.phone || '';

  // Parse shipping info
  const shippingPrice = typeof (order as any).shippingId === 'object' && (order as any).shippingId !== null
    ? ((order as any).shippingId as any).price
    : (Number(order.finalPrice ?? 0) - Number(order.subTotal ?? 0));

  const shippingGov = typeof (order as any).shippingId === 'object' && (order as any).shippingId !== null
    ? ((order as any).shippingId as any).government
    : '';

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between">
            <span>Order Details</span>
            <Badge className={getStatusColor(order.status)}>
              <span className="flex items-center gap-1">
                {getStatusIcon(order.status)}
                {order.status.charAt(0).toUpperCase() + order.status.slice(1).replace('_', ' ')}
              </span>
            </Badge>
          </DialogTitle>
          <DialogDescription>
            Order ID: {order._id}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 mb-6 bg-white/40 backdrop-blur-sm p-4 rounded-xl border border-white/20 shadow-sm">
          <Button variant="outline" onClick={() => printInvoice(order, deposit)}>
            <Printer className="mr-2 h-4 w-4" />
            Print Invoice
          </Button>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-muted-foreground whitespace-nowrap">Deposit:</span>
              <Input
                type="number"
                placeholder="Deposit amount"
                value={depositInput}
                onChange={(e) => setDepositInput(e.target.value)}
                className="w-32 bg-white/50 border-white/20 focus:bg-white"
                min="0"
              />
            </div>
            <Button
              variant="secondary"
              disabled={savingDeposit}
              onClick={async () => {
                const amount = parseFloat(depositInput);
                if (isNaN(amount) || amount < 0) {
                  toast.error('Please enter a valid deposit amount');
                  return;
                }
                try {
                  setSavingDeposit(true);
                  await orderApi.updateDeposit(order._id, amount);
                  setDeposit(amount);
                  toast.success('Deposit updated successfully');
                  if (onUpdate) {
                    onUpdate();
                  }
                } catch (error) {
                  console.error('Failed to update deposit:', error);
                } finally {
                  setSavingDeposit(false);
                }
              }}
            >
              {savingDeposit ? 'Saving...' : 'Save Deposit'}
            </Button>
            {deposit > 0 && (
              <Button
                variant="ghost"
                size="sm"
                disabled={savingDeposit}
                onClick={async () => {
                  try {
                    setSavingDeposit(true);
                    await orderApi.updateDeposit(order._id, 0);
                    setDeposit(0);
                    setDepositInput('0');
                    toast.success('Deposit cleared');
                    if (onUpdate) {
                      onUpdate();
                    }
                  } catch (error) {
                    console.error('Failed to clear deposit:', error);
                  } finally {
                    setSavingDeposit(false);
                  }
                }}
              >
                Clear
              </Button>
            )}
          </div>
        </div>

        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <User className="h-5 w-5" />
                  Customer Information
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div>
                  <span className="font-medium">Name:</span> {customerName || 'Guest'}
                </div>
                <div>
                  <span className="font-medium">Email:</span> {customerEmail}
                </div>
                <div>
                  <span className="font-medium">Phone:</span> {customerPhone}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MapPin className="h-5 w-5" />
                  Shipping Address
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div>{order.address || '-'}</div>
                {shippingGov && (
                  <div className="mt-1 text-muted-foreground">
                    <span className="font-medium text-gray-700">Government:</span> {shippingGov}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* ── WhatsApp Confirmation & Deposit Status ─────────────────── */}
          <Card className="border-green-200 bg-gradient-to-br from-green-50/50 via-white to-emerald-50/30 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center justify-between text-base">
                <span className="flex items-center gap-2 text-green-900 font-semibold">
                  <MessageSquare className="h-5 w-5 text-green-600" />
                  WhatsApp Tracking & Confirmation
                </span>
                {order.whatsappConfirmation?.confirmedAt ? (
                  <Badge className="bg-green-100 text-green-800 border-green-300 font-medium">
                    Order Confirmed via WA
                  </Badge>
                ) : (
                  <Badge variant="outline" className="text-yellow-700 bg-yellow-50 border-yellow-200">
                    Awaiting WA Reply
                  </Badge>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="bg-white/90 p-3 rounded-lg border border-green-100 shadow-xs">
                  <div className="text-xs text-muted-foreground font-medium mb-1">Order Confirmation</div>
                  {order.whatsappConfirmation?.confirmedAt ? (
                    <div>
                      <div className="font-semibold text-green-700 flex items-center gap-1.5 text-sm">
                        <CheckCircle className="h-4 w-4 text-green-600" />
                        Confirmed by Customer
                      </div>
                      <div className="text-xs text-gray-500 mt-1">
                        {new Date(order.whatsappConfirmation.confirmedAt).toLocaleString()}
                      </div>
                      {order.whatsappConfirmation.whatsappPhone && (
                        <div className="text-xs text-gray-600 mt-0.5">
                          Phone: <span className="font-mono font-medium">{order.whatsappConfirmation.whatsappPhone}</span>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="text-xs text-gray-500 italic flex items-center gap-1">
                      <span className="h-2 w-2 rounded-full bg-yellow-400 animate-pulse" />
                      Pending confirmation response
                    </div>
                  )}
                </div>

                <div className="bg-white/90 p-3 rounded-lg border border-green-100 shadow-xs">
                  <div className="text-xs text-muted-foreground font-medium mb-1">Deposit Confirmation</div>
                  {order.depositConfirmation?.depositConfirmed ? (
                    <div>
                      <div className="font-semibold text-emerald-700 flex items-center gap-1.5 text-sm">
                        <CheckCircle className="h-4 w-4 text-emerald-600" />
                        Deposit Confirmed
                      </div>
                      <div className="text-xs text-gray-500 mt-1">
                        {new Date(order.depositConfirmation.confirmedAt).toLocaleString()}
                      </div>
                      <div className="text-xs text-emerald-600 font-medium mt-0.5">
                        Receipt verified via WhatsApp
                      </div>
                    </div>
                  ) : (
                    <div className="text-xs text-gray-500 italic flex items-center gap-1">
                      <span className="h-2 w-2 rounded-full bg-gray-300" />
                      Deposit receipt not received yet
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* ── Cancelled via WhatsApp ──────────────────────────────────── */}
          {order.status === 'cancelled' && (order as any).whatsappConfirmation?.cancelledVia === 'whatsapp' && (
            <Card className="border-red-200 bg-gradient-to-br from-red-50/60 via-white to-red-50/30 shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center justify-between text-base">
                  <span className="flex items-center gap-2 text-red-900 font-semibold">
                    <XCircle className="h-5 w-5 text-red-500" />
                    Cancelled via WhatsApp
                  </span>
                  <Badge className="bg-red-100 text-red-800 border-red-300 font-medium">
                    Customer Cancelled
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="bg-white/90 p-3 rounded-lg border border-red-100">
                  <div className="text-xs text-muted-foreground font-medium mb-1">Cancellation Details</div>
                  {(order as any).whatsappConfirmation?.cancelledAt && (
                    <div className="text-xs text-gray-500">
                      Cancelled at: <span className="font-medium text-gray-700">
                        {new Date((order as any).whatsappConfirmation.cancelledAt).toLocaleString()}
                      </span>
                    </div>
                  )}
                  {(order as any).whatsappConfirmation?.whatsappPhone && (
                    <div className="text-xs text-gray-500 mt-1">
                      WhatsApp: <span className="font-mono font-medium text-gray-700">
                        {(order as any).whatsappConfirmation.whatsappPhone}
                      </span>
                    </div>
                  )}
                  <div className="text-xs text-red-500 font-medium mt-1.5">
                    Customer replied ❌ <span className="font-arabic">إلغاء</span> / 2 on WhatsApp
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                {order.paymentWay === 'card' ? <CreditCard className="h-5 w-5" /> : <Wallet className="h-5 w-5" />}
                Payment Information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div className="space-y-2">
                <div>
                  <span className="font-medium">Method:</span>
                  <span className="ml-2 capitalize bg-gray-100 text-gray-800 px-2 py-1 rounded-md">
                    {order.paymentWay}
                  </span>
                </div>

                {order.paidAt ? (
                  <div>
                    <span className="font-medium">Paid At:</span>
                    <span className="ml-2 text-green-700 font-semibold">
                      {new Date(order.paidAt).toLocaleString()}
                    </span>
                  </div>
                ) : (
                  <div className="text-red-500 font-medium">Not Paid Yet</div>
                )}
              </div>

              {order.depositReceipt?.secure_url && (
                <div className="pt-4 border-t border-gray-100">
                  <div className="font-medium mb-3 flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <Printer className="h-4 w-4" />
                      Deposit Receipt Screenshot
                      {order.depositConfirmation?.confirmedVia === 'whatsapp' && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-green-100 text-green-700 border border-green-200">
                          <MessageSquare className="h-3 w-3" />
                          Received via WhatsApp
                        </span>
                      )}
                    </span>
                    <a
                      href={normalizeImageUrl(order.depositReceipt.secure_url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-blue-600 hover:text-blue-800 flex items-center gap-1 font-medium"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Open Full Image
                    </a>
                  </div>
                  <div className="relative group rounded-lg overflow-hidden border bg-gray-50 flex items-center justify-center p-2">
                    <img 
                      src={normalizeImageUrl(order.depositReceipt.secure_url)} 
                      alt="Deposit Receipt" 
                      className="max-h-72 object-contain rounded-md shadow-sm cursor-pointer transition-transform duration-200 group-hover:scale-[1.01]"
                      onClick={() => window.open(normalizeImageUrl(order.depositReceipt?.secure_url), '_blank')}
                    />
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
                      <span className="text-white font-medium bg-black/60 px-3 py-1.5 rounded-full text-xs backdrop-blur-sm flex items-center gap-1">
                        <ExternalLink className="h-3.5 w-3.5" />
                        Click to enlarge
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>


          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Package className="h-5 w-5" />
                Order Items
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {order.products?.map((item: any, index: number) => {
                  const unit = Number(item.unitPrice ?? item.finalPrice ?? 0);
                  const qty = Number(item.quantity ?? 1);
                  const title = item.name || item.productId || 'Product';
                  const variantInfo = getVariantInfo(item.productId, item.variantId, item.sizeId);
                  
                  console.log(`Order item ${index}:`, {
                    productId: item.productId,
                    variantId: item.variantId,
                    sizeId: item.sizeId,
                    variantInfo,
                    hasProduct: !!productDetails[item.productId],
                  });
                  
                  return (
                    <div key={index} className="flex items-center space-x-4 p-4 border rounded-lg">
                      <div className="w-16 h-16 rounded-lg overflow-hidden bg-gray-100 flex items-center justify-center">
                        <Package className="h-6 w-6 text-gray-400" />
                      </div>
                      <div className="flex-1">
                        <h4 className="font-medium">{title}</h4>
                        <div className="flex items-center gap-4 mt-2 flex-wrap">
                          <span className="text-sm">Quantity: {qty}</span>
                          <span className="text-sm">Unit: L.E{unit.toFixed(2)}</span>
                          
                          {/* Debug Info */}
                          {loadingProducts && (
                            <span className="text-xs text-gray-500">Loading...</span>
                          )}
                          
                          {/* Color Display */}
                          {variantInfo.color && (
                            <div className="flex items-center gap-2">
                              <span className="text-sm text-gray-600">Color:</span>
                              <div 
                                className="w-6 h-6 rounded-full border-2 border-gray-300 shadow-sm"
                                style={{ backgroundColor: variantInfo.color }}
                                title={variantInfo.color}
                              />
                            </div>
                          )}
                          
                          {/* Size Display */}
                          {variantInfo.size && (
                            <div className="flex items-center gap-2">
                              <span className="text-sm text-gray-600">Size:</span>
                              <Badge variant="outline" className="font-normal">
                                {variantInfo.size}
                              </Badge>
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-medium">L.E{(unit * qty).toFixed(2)}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Order Summary</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span>Subtotal:</span>
                  <span>L.E{Number(order.subTotal ?? 0).toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Shipping:</span>
                  <span>L.E{Number(shippingPrice ?? 0).toFixed(2)}</span>
                </div>
                <Separator />
                <div className="flex justify-between font-medium text-lg">
                  <span>Total:</span>
                  <span>L.E{Number(order.finalPrice ?? 0).toFixed(2)}</span>
                </div>
                {deposit > 0 && (
                  <>
                    <div className="flex justify-between text-green-600">
                      <span>Deposit Paid:</span>
                      <span>- L.E{deposit.toFixed(2)}</span>
                    </div>
                    <Separator />
                    <div className="flex justify-between font-bold text-lg text-primary">
                      <span>Remaining Balance:</span>
                      <span>L.E{(Number(order.finalPrice ?? 0) - deposit).toFixed(2)}</span>
                    </div>
                  </>
                )}
              </div>
            </CardContent>
          </Card>

          {/* ── Akkedli WhatsApp Confirmation Card ───────────────────────────── */}
          <Card className="border-blue-200 bg-gradient-to-br from-blue-50/70 via-indigo-50/30 to-white shadow-sm overflow-hidden">
            <CardHeader className="pb-3 border-b border-blue-100/60">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <CardTitle className="flex items-center gap-2.5 text-base text-gray-900">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
                    <MessageSquare className="h-5 w-5" />
                  </div>
                  <div>
                    <span className="font-bold">Akkedli Order Confirmation</span>
                    <span className="block text-xs text-muted-foreground font-normal">
                      WhatsApp confirmation &amp; outbound webhook sync
                    </span>
                  </div>
                </CardTitle>

                <div>
                  {order.akkedliSubmission?.confirmationStatus === 'confirmed' ? (
                    <Badge className="bg-emerald-100 text-emerald-800 border-emerald-300 font-semibold text-xs py-1 px-3">
                      <CheckCircle className="h-3.5 w-3.5 mr-1 text-emerald-600" /> Confirmed via Akkedli
                    </Badge>
                  ) : order.akkedliSubmission?.confirmationStatus === 'cancelled' ? (
                    <Badge className="bg-rose-100 text-rose-800 border-rose-300 font-semibold text-xs py-1 px-3">
                      <XCircle className="h-3.5 w-3.5 mr-1 text-rose-600" /> Cancelled via Akkedli
                    </Badge>
                  ) : order.akkedliSubmission?.status === 'submitted' ? (
                    <Badge className="bg-blue-100 text-blue-800 border-blue-300 font-semibold text-xs py-1 px-3">
                      <CheckCircle className="h-3.5 w-3.5 mr-1 text-blue-600" /> Sent to Akkedli (Pending WA)
                    </Badge>
                  ) : order.akkedliSubmission?.status === 'failed' ? (
                    <Badge className="bg-rose-100 text-rose-800 border-rose-300 font-semibold text-xs py-1 px-3">
                      <AlertCircle className="h-3.5 w-3.5 mr-1 text-rose-600" /> Submission Failed
                    </Badge>
                  ) : (
                    <Badge className="bg-amber-50 text-amber-800 border-amber-300 font-medium text-xs py-1 px-3">
                      Not Submitted
                    </Badge>
                  )}
                </div>
              </div>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-sm">
                <div className="bg-white/80 p-3 rounded-lg border border-blue-100">
                  <span className="text-xs text-muted-foreground font-medium block">External Order ID</span>
                  <span className="font-mono font-bold text-gray-800">
                    {order.akkedliSubmission?.externalOrderId || `EXC-${order._id}`}
                  </span>
                </div>

                <div className="bg-white/80 p-3 rounded-lg border border-blue-100">
                  <span className="text-xs text-muted-foreground font-medium block">Confirmation Status</span>
                  <span className="font-semibold text-gray-800 capitalize">
                    {order.akkedliSubmission?.confirmationStatus || (order.akkedliSubmission?.status === 'submitted' ? 'pending' : 'not submitted')}
                  </span>
                </div>

                <div className="bg-white/80 p-3 rounded-lg border border-blue-100">
                  <span className="text-xs text-muted-foreground font-medium block">Attempts</span>
                  <span className="font-semibold text-gray-800">
                    {order.akkedliSubmission?.attempts || 0} attempt(s)
                  </span>
                </div>
              </div>

              {order.akkedliSubmission?.akkedliOrderId && (
                <div className="bg-blue-100/70 p-3 rounded-lg border border-blue-200 text-xs text-blue-900">
                  <span className="font-bold block mb-0.5">Akkedli Order ID:</span>
                  <span className="font-mono">{order.akkedliSubmission.akkedliOrderId}</span>
                  {order.akkedliSubmission.confirmedAt && (
                    <span className="block mt-1">
                      Confirmed at: {new Date(order.akkedliSubmission.confirmedAt).toLocaleString()}
                    </span>
                  )}
                  {order.akkedliSubmission.cancelledAt && (
                    <span className="block mt-1 text-rose-700">
                      Cancelled at: {new Date(order.akkedliSubmission.cancelledAt).toLocaleString()}
                    </span>
                  )}
                </div>
              )}

              {order.akkedliSubmission?.lastError && (
                <div className="bg-rose-50 p-3 rounded-lg border border-rose-200 text-xs text-rose-800">
                  <span className="font-bold block mb-0.5">
                    Last Error{order.akkedliSubmission.lastErrorCode ? ` (${order.akkedliSubmission.lastErrorCode})` : ''}:
                  </span>
                  {order.akkedliSubmission.lastError}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-2">
                {order.akkedliSubmission?.status !== 'submitted' && (
                  <Button
                    size="sm"
                    disabled={retryingAkkedli}
                    onClick={handleRetryAkkedli}
                    className="bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs"
                  >
                    <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${retryingAkkedli ? 'animate-spin' : ''}`} />
                    {retryingAkkedli ? 'Submitting to Akkedli...' : 'Submit to Akkedli'}
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>

          {/* ── Flextock Fulfillment Card ────────────────────────────────────── */}
          <Card className="border-indigo-200 bg-gradient-to-br from-indigo-50/70 via-blue-50/30 to-white shadow-sm overflow-hidden">
            <CardHeader className="pb-3 border-b border-indigo-100/60">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <CardTitle className="flex items-center gap-2.5 text-base text-gray-900">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
                    <Truck className="h-5 w-5" />
                  </div>
                  <div>
                    <span className="font-bold">Flextock Fulfillment</span>
                    <span className="block text-xs text-muted-foreground font-normal">
                      Automated courier dispatch &amp; delivery tracking
                    </span>
                  </div>
                </CardTitle>

                <div>
                  {order.flextockSubmission?.status === 'submitted' && (
                    <Badge className="bg-emerald-100 text-emerald-800 border-emerald-300 font-semibold text-xs py-1 px-3">
                      <CheckCircle className="h-3.5 w-3.5 mr-1 text-emerald-600" /> Submitted to Flextock
                    </Badge>
                  )}
                  {order.flextockSubmission?.status === 'failed' && (
                    <Badge className="bg-rose-100 text-rose-800 border-rose-300 font-semibold text-xs py-1 px-3">
                      <AlertCircle className="h-3.5 w-3.5 mr-1 text-rose-600" /> Submission Failed
                    </Badge>
                  )}
                  {(!order.flextockSubmission || order.flextockSubmission?.status === 'not_submitted') && (
                    <Badge className="bg-amber-50 text-amber-800 border-amber-300 font-medium text-xs py-1 px-3">
                      {order.status === 'placed' || order.status === 'on_way' ? 'Pending Submission' : 'Not Submitted'}
                    </Badge>
                  )}
                </div>
              </div>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-sm">
                <div className="bg-white/80 p-3 rounded-lg border border-indigo-100">
                  <span className="text-xs text-muted-foreground font-medium block">Flextock Order Code</span>
                  <span className="font-mono font-bold text-gray-800">
                    {order.flextockSubmission?.flextockOrderCode || `EXC-${order._id}`}
                  </span>
                </div>

                <div className="bg-white/80 p-3 rounded-lg border border-indigo-100">
                  <span className="text-xs text-muted-foreground font-medium block">Submission Status</span>
                  <span className="font-semibold text-gray-800 capitalize">
                    {order.flextockSubmission?.status?.replace('_', ' ') || 'Not Submitted'}
                  </span>
                </div>

                <div className="bg-white/80 p-3 rounded-lg border border-indigo-100">
                  <span className="text-xs text-muted-foreground font-medium block">Attempts</span>
                  <span className="font-semibold text-gray-800">
                    {order.flextockSubmission?.attempts || 0} attempt(s)
                  </span>
                </div>
              </div>

              {order.flextockSubmission?.lastStatusNote && (
                <div className="bg-blue-100/70 p-3 rounded-lg border border-blue-200 text-xs text-blue-900">
                  <span className="font-bold block mb-0.5">Tracking Update:</span>
                  {order.flextockSubmission.lastStatusNote}
                </div>
              )}

              {order.flextockSubmission?.lastError && (
                <div className="bg-rose-50 p-3 rounded-lg border border-rose-200 text-xs text-rose-800">
                  <span className="font-bold block mb-0.5">Last Error:</span>
                  {order.flextockSubmission.lastError}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-2">
                <Button
                  size="sm"
                  disabled={retryingFlextock}
                  onClick={handleRetryFlextock}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs"
                >
                  <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${retryingFlextock ? 'animate-spin' : ''}`} />
                  {order.flextockSubmission?.status === 'submitted' ? 'Re-Submit to Flextock' : 'Submit to Flextock'}
                </Button>

                {(order.flextockSubmission?.status === 'submitted' || order.flextockSubmission?.flextockOrderCode) && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={syncingFlextock}
                    onClick={handleSyncFlextock}
                    className="bg-white border-indigo-200 text-indigo-700 hover:bg-indigo-50 text-xs rounded-lg"
                  >
                    <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${syncingFlextock ? 'animate-spin' : ''}`} />
                    {syncingFlextock ? 'Syncing...' : 'Sync Courier Status'}
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Order Actions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center space-x-4">
                <label className="text-sm font-medium">Update Status:</label>
                <Select value={order.status} onValueChange={handleStatusChange}>
                  <SelectTrigger className="w-40">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="placed">Placed</SelectItem>
                    <SelectItem value="on_way">On Way</SelectItem>
                    <SelectItem value="delivered">Delivered</SelectItem>
                    <SelectItem value="cancelled">Cancelled</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {order.status !== 'cancelled' && order.status !== 'delivered' && (
                <Button
                  variant="destructive"
                  onClick={handleCancel}
                  className="w-full"
                >
                  <XCircle className="mr-2 h-4 w-4" />
                  Cancel Order
                </Button>
              )}
            </CardContent>
          </Card>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default OrderDetails;

