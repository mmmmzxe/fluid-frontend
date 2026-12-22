import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Eye, Package, Truck, CheckCircle, XCircle, ShoppingCart, DollarSign, MessageSquare } from 'lucide-react';
import { toast } from 'sonner';
import DataTable, { Column } from '@/components/admin/DataTable';
import OrderDetails from '@/components/admin/OrderDetails';
import ConfirmDialog from '@/components/admin/ConfirmDialog';
import EnhancedStatsCard from '@/components/admin/EnhancedStatsCard';
import EnhancedBadge from '@/components/admin/EnhancedBadge';
import { orderApi, Order } from '@/services/adminApi';
import { useConfirmDialog } from '@/hooks/useConfirmDialog';
import { getCustomerName, getCustomerEmail } from '@/utils/adminHelpers';

const OrderManagement: React.FC = () => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [showDetails, setShowDetails] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);
  const [batchSubmitting, setBatchSubmitting] = useState(false);
  const { dialogState, confirm, closeDialog } = useConfirmDialog();

  const handleBatchSubmitToAkkedli = async () => {
    if (selectedOrderIds.length === 0) return;
    try {
      setBatchSubmitting(true);
      const res = await orderApi.bulkSubmitAkkedli(selectedOrderIds);
      const results = res.data || [];
      const successful = results.filter((r) => r.status === 'success').length;
      const failed = results.filter((r) => r.status === 'failed').length;

      if (failed === 0) {
        toast.success(`All ${successful} orders submitted to Akkedli successfully!`);
      } else {
        toast.warning(`${successful} orders submitted, ${failed} failed.`);
      }

      setSelectedOrderIds([]);
      fetchOrders();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to submit selected orders to Akkedli');
    } finally {
      setBatchSubmitting(false);
    }
  };

  const handleBatchSubmitToFlextock = async () => {
    if (selectedOrderIds.length === 0) return;
    try {
      setBatchSubmitting(true);
      const res = await orderApi.bulkSubmitFlextock(selectedOrderIds);
      const results = res.data || [];
      const successful = results.filter((r) => r.status === 'success').length;
      const failed = results.filter((r) => r.status === 'failed').length;

      if (failed === 0) {
        toast.success(`All ${successful} orders submitted to Flextock successfully!`);
      } else {
        toast.warning(`${successful} orders submitted, ${failed} failed.`);
      }

      setSelectedOrderIds([]);
      fetchOrders();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to submit selected orders to Flextock');
    } finally {
      setBatchSubmitting(false);
    }
  };

  const fetchOrders = async () => {
    try {
      setLoading(true);
      const response = await orderApi.getAll();
      const fetchedOrders = response.data || [];
      setOrders(fetchedOrders);
      
      // Update selectedOrder if it is currently open
      setSelectedOrder((currentSelected) => {
        if (!currentSelected) return null;
        const updated = fetchedOrders.find((o) => o._id === currentSelected._id);
        return updated || currentSelected;
      });
    } catch (error) {
      toast.error('Failed to fetch orders');
      console.error('Error fetching orders:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  const handleStatusUpdate = async (order: Order, newStatus: string) => {
    try {
      await orderApi.updateStatus(order._id, newStatus);
      toast.success('Order status updated successfully');
      fetchOrders();
    } catch (error) {
      toast.error('Failed to update order status');
      console.error('Error updating order status:', error);
    }
  };

  const handleCancelOrder = (order: Order) => {
    confirm(
      'Cancel Order',
      `Are you sure you want to cancel order ${order._id.slice(-8).toUpperCase()}? This action cannot be undone.`,
      async () => {
        try {
          await orderApi.updateStatus(order._id, 'cancelled');
          toast.success('Order cancelled successfully');
          fetchOrders();
        } catch (error) {
          toast.error('Failed to cancel order');
          console.error('Error cancelling order:', error);
        }
      },
      'destructive'
    );
  };

  const handleView = (order: Order) => {
    setSelectedOrder(order);
    setShowDetails(true);
  };

  const getStatusVariant = (status: string): 'success' | 'warning' | 'error' | 'info' | 'purple' => {
    switch (status) {
      case 'pending':
        return 'warning';
      case 'pending_deposit':
        return 'purple';
      case 'placed':
        return 'info';
      case 'on_way':
        return 'purple';
      case 'delivered':
        return 'success';
      case 'cancelled':
        return 'error';
      default:
        return 'info';
    }
  };

  const getStatusLabel = (status: string): string => {
    switch (status) {
      case 'pending': return 'Pending';
      case 'pending_deposit': return 'Pending Deposit';
      case 'placed': return 'Placed';
      case 'on_way': return 'On Way';
      case 'delivered': return 'Delivered';
      case 'cancelled': return 'Cancelled';
      default: return status;
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'pending':
        return <Package className="h-4 w-4" />;
      case 'pending_deposit':
        return <DollarSign className="h-4 w-4" />;
      case 'placed':
        return <Package className="h-4 w-4" />;
      case 'on_way':
        return <Truck className="h-4 w-4" />;
      case 'delivered':
        return <CheckCircle className="h-4 w-4" />;
      case 'cancelled':
        return <XCircle className="h-4 w-4" />;
      default:
        return <Package className="h-4 w-4" />;
    }
  };

  const filteredOrders = (orders || []).filter(order => {
    const customerName = getCustomerName(order);
    const customerEmail = getCustomerEmail(order);

    const matchesSearch =
      order._id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      customerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      customerEmail.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesStatus = !statusFilter || order.status === statusFilter;

    return matchesSearch && matchesStatus;
  }).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const paginatedOrders = filteredOrders.slice(
    (page - 1) * pageSize,
    page * pageSize
  );

  const isAllPageSelected =
    paginatedOrders.length > 0 &&
    paginatedOrders.every((o) => selectedOrderIds.includes(o._id));

  const isSomePageSelected =
    paginatedOrders.some((o) => selectedOrderIds.includes(o._id)) && !isAllPageSelected;

  const toggleSelectAllPage = () => {
    if (isAllPageSelected) {
      const idsToRemove = new Set(paginatedOrders.map((o) => o._id));
      setSelectedOrderIds((prev) => prev.filter((id) => !idsToRemove.has(id)));
    } else {
      const idsToAdd = paginatedOrders.map((o) => o._id);
      setSelectedOrderIds((prev) => Array.from(new Set([...prev, ...idsToAdd])));
    }
  };

  const columns: Column<Order>[] = [
    {
      key: 'select' as any,
      title: (
        <div className="flex items-center justify-center pl-1" onClick={(e) => e.stopPropagation()}>
          <Checkbox
            checked={isAllPageSelected ? true : isSomePageSelected ? 'indeterminate' : false}
            onCheckedChange={toggleSelectAllPage}
            aria-label="Select all orders on this page"
          />
        </div>
      ),
      render: (_, row: Order) => (
        <div className="flex items-center justify-center pl-1" onClick={(e) => e.stopPropagation()}>
          <Checkbox
            checked={selectedOrderIds.includes(row._id)}
            onCheckedChange={(checked) => {
              if (checked) {
                setSelectedOrderIds((prev) => [...prev, row._id]);
              } else {
                setSelectedOrderIds((prev) => prev.filter((id) => id !== row._id));
              }
            }}
            aria-label={`Select order ${row._id}`}
          />
        </div>
      ),
      width: '44px',
    },
    {
      key: '_id',
      title: 'Order ID',
      render: (value) => (
        <div className="font-mono text-sm">
          {value.slice(-8).toUpperCase()}
        </div>
      ),
    },
    {
      key: 'createdBy' as any,
      title: 'Customer',
      render: (_, row) => {
        const name = getCustomerName(row);
        const email = getCustomerEmail(row);
        return (
          <div>
            <div className="font-medium">{name}</div>
            <div className="text-sm text-muted-foreground">{email}</div>
          </div>
        );
      },
    },
    {
      key: 'products' as any,
      title: 'Items',
      render: (value) => (
        <Badge variant="secondary">
          {(value?.length || 0)} item{(value?.length || 0) !== 1 ? 's' : ''}
        </Badge>
      ),
    },
    {
      key: 'finalPrice' as any,
      title: 'Total',
      render: (value) => (
        <div className="font-medium">L.E {Number(value || 0).toFixed(2)}</div>
      ),
      sortable: true,
    },
    {
      key: 'status',
      title: 'Status',
      render: (value, row) => (
        <div className="flex flex-col gap-1">
          <EnhancedBadge variant={getStatusVariant(value)} glow>
            <span className="flex items-center gap-1">
              {getStatusIcon(value)}
              {getStatusLabel(value)}
            </span>
          </EnhancedBadge>
          {/* WhatsApp confirmation badges */}
          {row.whatsappConfirmation?.confirmedAt && (
            <span
              className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-green-100 text-green-700 border border-green-200"
              title={`Confirmed via WhatsApp on ${new Date(row.whatsappConfirmation.confirmedAt).toLocaleString()}`}
            >
              <MessageSquare className="h-2.5 w-2.5" />
              WA Confirmed
            </span>
          )}
          {row.depositConfirmation?.depositConfirmed && (
            <span
              className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 border border-emerald-200"
              title={`Deposit confirmed via WhatsApp on ${new Date(row.depositConfirmation.confirmedAt).toLocaleString()}`}
            >
              <MessageSquare className="h-2.5 w-2.5" />
              WA Deposit ✓
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'akkedliSubmission' as any,
      title: 'Akkedli',
      render: (_, row: Order) => {
        const sub = row.akkedliSubmission;
        if (sub?.confirmationStatus === 'confirmed') {
          return (
            <span
              className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200"
              title={`Akkedli Confirmed: ${sub.externalOrderId || 'Confirmed'}`}
            >
              <CheckCircle className="h-3 w-3 text-emerald-600" />
              Confirmed
            </span>
          );
        }
        if (sub?.confirmationStatus === 'cancelled') {
          return (
            <span
              className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200"
              title="Cancelled via Akkedli"
            >
              <XCircle className="h-3 w-3 text-rose-500" />
              Cancelled
            </span>
          );
        }
        if (sub?.status === 'submitted') {
          return (
            <span
              className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200"
              title={`External Order ID: ${sub.externalOrderId || 'Submitted'}`}
            >
              <MessageSquare className="h-3 w-3 text-blue-600" />
              Sent (WA Pending)
            </span>
          );
        }
        if (sub?.status === 'failed') {
          return (
            <span
              className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200"
              title={sub.lastError || 'Submission failed'}
            >
              <XCircle className="h-3 w-3 text-rose-500" />
              Failed
            </span>
          );
        }
        return (
          <span className="text-xs text-gray-400">
            {row.status === 'placed' || row.status === 'on_way' ? 'Pending' : '—'}
          </span>
        );
      },
    },
    {
      key: 'flextockSubmission' as any,
      title: 'Flextock',
      render: (_, row: Order) => {
        const sub = row.flextockSubmission;
        if (sub?.status === 'submitted') {
          return (
            <span
              className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200"
              title={`Flextock Code: ${sub.flextockOrderCode || 'Submitted'}`}
            >
              <Truck className="h-3 w-3 text-indigo-600" />
              {sub.flextockOrderCode ? sub.flextockOrderCode.slice(0, 14) : 'Submitted'}
            </span>
          );
        }
        if (sub?.status === 'failed') {
          return (
            <span
              className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200"
              title={sub.lastError || 'Submission failed'}
            >
              <XCircle className="h-3 w-3 text-rose-500" />
              Failed
            </span>
          );
        }
        return (
          <span className="text-xs text-gray-400">
            {row.status === 'placed' || row.status === 'on_way' ? 'Pending' : '—'}
          </span>
        );
      },
    },
    {
      key: 'createdAt',
      title: 'Date',
      render: (value) => new Date(value).toLocaleDateString(),
      sortable: true,
    },
  ];

  const statusFilters = [
    {
      key: 'status',
      label: 'Status',
      options: [
        { value: '', label: 'All Status' },
        { value: 'pending', label: 'Pending' },
        { value: 'pending_deposit', label: 'Pending Deposit (WA)' },
        { value: 'placed', label: 'Placed' },
        { value: 'on_way', label: 'On Way' },
        { value: 'delivered', label: 'Delivered' },
        { value: 'cancelled', label: 'Cancelled' },
      ],
      onFilter: setStatusFilter,
    },
  ];

  const actions = [
    {
      label: 'Confirm / Mark Placed',
      onClick: (order: Order) => handleStatusUpdate(order, 'placed'),
      icon: <Package className="h-4 w-4" />,
    },
    {
      label: 'Submit to Akkedli',
      onClick: async (order: Order) => {
        try {
          const res = await orderApi.retryAkkedli(order._id);
          const updatedOrder = (res as any)?.data || res;
          if (updatedOrder?.akkedliSubmission?.status === 'failed') {
            toast.error(`Akkedli submission failed: ${updatedOrder.akkedliSubmission.lastError || 'Unknown error'}`);
          } else {
            toast.success('Submitted to Akkedli successfully');
          }
          fetchOrders();
        } catch (error: any) {
          toast.error(error?.response?.data?.message || 'Failed to submit to Akkedli');
        }
      },
      icon: <MessageSquare className="h-4 w-4" />,
    },
    {
      label: 'Submit to Flextock',
      onClick: async (order: Order) => {
        try {
          await orderApi.retryFlextock(order._id);
          toast.success('Submitted to Flextock successfully');
          fetchOrders();
        } catch (error: any) {
          toast.error(error?.response?.data?.message || 'Failed to submit to Flextock');
        }
      },
      icon: <Truck className="h-4 w-4" />,
    },
    {
      label: 'Mark as On Way',
      onClick: (order: Order) => handleStatusUpdate(order, 'on_way'),
      icon: <Truck className="h-4 w-4" />,
    },
    {
      label: 'Mark as Delivered',
      onClick: (order: Order) => handleStatusUpdate(order, 'delivered'),
      icon: <CheckCircle className="h-4 w-4" />,
    },
    {
      label: 'Cancel Order',
      onClick: handleCancelOrder,
      icon: <XCircle className="h-4 w-4" />,
    },
  ];

  return (
    <div className="space-y-4 md:space-y-8">
      {/* Header with Gradient */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl md:text-4xl font-bold bg-gradient-to-r from-purple-600 via-blue-600 to-cyan-600 bg-clip-text text-transparent">
            Order Management
          </h1>
          <p className="text-sm md:text-base text-muted-foreground mt-1 md:mt-2">
            Manage customer orders and track their status
          </p>
        </div>
      </div>

      {/* Order Stats */}
      <div className="grid gap-4 md:gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
        <EnhancedStatsCard
          title="Total Orders"
          value={orders.length}
          icon={ShoppingCart}
          gradient="blue"
          loading={loading}
        />
        <EnhancedStatsCard
          title="Pending Orders"
          value={orders.filter(order => order.status === 'pending').length}
          icon={Package}
          gradient="orange"
          loading={loading}
        />
        <EnhancedStatsCard
          title="On Way Orders"
          value={orders.filter(order => order.status === 'on_way').length}
          icon={Truck}
          gradient="cyan"
          loading={loading}
        />
        <EnhancedStatsCard
          title="Total Revenue"
          value={`L.E ${orders.filter(order => order.status === 'delivered').reduce((sum, order) => sum + Number(order.finalPrice || 0), 0).toLocaleString()}`}
          icon={DollarSign}
          gradient="green"
          loading={loading}
        />
      </div>

      {/* Batch Action Toolbar for Akkedli */}
      {selectedOrderIds.length > 0 && (
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-4 rounded-2xl bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 text-white shadow-xl border border-white/20 animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20 backdrop-blur-md shadow-inner flex-shrink-0">
              <MessageSquare className="h-5 w-5 text-white" />
            </div>
            <div>
              <p className="font-bold text-sm">
                {selectedOrderIds.length} {selectedOrderIds.length === 1 ? 'order' : 'orders'} selected
              </p>
              <p className="text-xs text-blue-100">
                Submit selected orders to Akkedli WhatsApp confirmation
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <Button
              size="sm"
              disabled={batchSubmitting}
              onClick={handleBatchSubmitToAkkedli}
              className="bg-white text-blue-700 hover:bg-blue-50 font-bold shadow-md h-9 px-4 rounded-xl text-xs"
            >
              <MessageSquare className={`mr-1.5 h-4 w-4 ${batchSubmitting ? 'animate-bounce' : ''}`} />
              {batchSubmitting ? 'Submitting to Akkedli...' : `Submit ${selectedOrderIds.length} to Akkedli`}
            </Button>
            <Button
              size="sm"
              disabled={batchSubmitting}
              onClick={handleBatchSubmitToFlextock}
              className="bg-white text-indigo-700 hover:bg-indigo-50 font-bold shadow-md h-9 px-4 rounded-xl text-xs"
            >
              <Truck className={`mr-1.5 h-4 w-4 ${batchSubmitting ? 'animate-bounce' : ''}`} />
              {batchSubmitting ? 'Submitting to Flextock...' : `Submit ${selectedOrderIds.length} to Flextock`}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={batchSubmitting}
              onClick={() => setSelectedOrderIds([])}
              className="text-white hover:bg-white/20 hover:text-white h-9 px-3 rounded-xl text-xs"
            >
              Clear Selection
            </Button>
          </div>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Orders</CardTitle>
          <CardDescription>
            A list of all customer orders
          </CardDescription>
        </CardHeader>
      
          <DataTable
            data={paginatedOrders}
            columns={columns}
            loading={loading}
            searchable
            searchPlaceholder="Search by ID, name, or email..."
            onSearch={setSearchQuery}
            onView={handleView}
            actions={actions}
            pagination={{
              page,
              pageSize,
              total: filteredOrders.length,
              onPageChange: setPage,
              onPageSizeChange: setPageSize,
            }}
            filters={statusFilters}
          />
        
      </Card>

      {/* Order Details Modal */}
      {showDetails && selectedOrder && (
        <OrderDetails
          order={selectedOrder}
          onClose={() => {
            setShowDetails(false);
            setSelectedOrder(null);
          }}
          onStatusUpdate={handleStatusUpdate}
          onCancel={handleCancelOrder}
          onUpdate={fetchOrders}
        />
      )}

      {/* Confirm Dialog */}
      <ConfirmDialog
        open={dialogState.open}
        onOpenChange={closeDialog}
        title={dialogState.title}
        description={dialogState.description}
        onConfirm={dialogState.onConfirm}
        variant={dialogState.variant}
        confirmText="Confirm"
      />
    </div>
  );
};

export default OrderManagement;
