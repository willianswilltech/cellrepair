import React, { useState, useEffect } from 'react';
import { 
  Plus, 
  Search, 
  Trash2, 
  DollarSign, 
  Calendar, 
  Tag, 
  CheckCircle2, 
  AlertCircle,
  X,
  Edit2,
  Repeat,
  CreditCard,
  Banknote,
  QrCode,
  Filter
} from 'lucide-react';
import { supabase } from '../supabase';
import { formatCurrency, formatDateOnly, formatCurrencyInput, parseCurrencyInput } from '../utils/format';
import { format, startOfWeek, endOfWeek, startOfMonth, endOfMonth } from 'date-fns';

interface Expense {
  id: string;
  description: string;
  amount: number;
  category: string;
  due_date: string;
  status: 'pending' | 'paid';
  is_recurring: boolean;
  frequency?: 'daily' | 'weekly' | 'monthly' | 'yearly';
  payment_method?: 'cash' | 'pix' | 'debit_card' | 'credit_card';
  paid_at?: string;
  created_at: string;
}

export default function Expenses({ user, isActive = true }: { user: any, isActive?: boolean }) {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [activeSession, setActiveSession] = useState<any>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'paid' | 'overdue'>('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [recurringFilter, setRecurringFilter] = useState<'all' | 'recurring' | 'one_time'>('all');
  const [paymentFilter, setPaymentFilter] = useState<'all' | 'cash' | 'pix' | 'debit_card' | 'credit_card'>('all');
  const [periodFilter, setPeriodFilter] = useState<'all' | 'today' | 'week' | 'month' | 'custom'>('all');
  const [dateRange, setDateRange] = useState({
    start: format(startOfMonth(new Date()), 'yyyy-MM-dd'),
    end: format(endOfMonth(new Date()), 'yyyy-MM-dd')
  });
  const [sortBy, setSortBy] = useState<'due_desc' | 'due_asc' | 'amount_desc' | 'amount_asc'>('due_desc');
  const [isSaving, setIsSaving] = useState(false);

  const [formData, setFormData] = useState({
    description: '',
    amount: '',
    category: '',
    due_date: new Date().toISOString().split('T')[0],
    status: 'pending' as 'pending' | 'paid',
    is_recurring: false,
    frequency: 'monthly' as 'daily' | 'weekly' | 'monthly' | 'yearly',
    payment_method: 'cash' as 'cash' | 'pix' | 'debit_card' | 'credit_card'
  });

  const categories = [
    'Aluguel',
    'Energia',
    'Água',
    'Internet',
    'Peças',
    'Ferramentas',
    'Marketing',
    'Outros'
  ];

  useEffect(() => {
    if (user?.id && isActive) {
      fetchExpenses();
      fetchActiveSession();
    }
  }, [user?.id, isActive]);

  const fetchActiveSession = async () => {
    try {
      if (!user?.id) return;
      const { data, error } = await supabase
        .from('cashier_sessions')
        .select('*')
        .eq('user_id', user.id)
        .eq('status', 'open')
        .order('opened_at', { ascending: false })
        .limit(1);

      if (error) throw error;
      setActiveSession(data && data.length > 0 ? data[0] : null);
    } catch (error) {
      console.error('Error fetching active session:', error);
    }
  };

  const fetchExpenses = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('expenses')
        .select('*')
        .eq('user_id', user.id)
        .order('due_date', { ascending: false });

      if (error) throw error;
      setExpenses(data || []);
    } catch (error) {
      console.error('Error fetching expenses:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const syncCashierMovement = async (expenseId: string, newStatus: 'paid' | 'pending', amount: number, description: string, paymentMethod: string, oldDescription?: string, oldAmount?: number) => {
    if (!activeSession) return;

    try {
      // Try to find an existing movement for this expense
      let { data: movements } = await supabase
        .from('cashier_movements')
        .select('*')
        .eq('user_id', user.id)
        .eq('type', 'sangria')
        .like('description', `%[EXP-${expenseId}]%`);

      // Fallback for older expenses that don't have the ID tag
      if ((!movements || movements.length === 0) && oldDescription && oldAmount) {
        const { data: fallbackMovements } = await supabase
          .from('cashier_movements')
          .select('*')
          .eq('user_id', user.id)
          .eq('type', 'sangria')
          .eq('amount', oldAmount)
          .eq('description', `Pagamento de Despesa: ${oldDescription}`);
        
        if (fallbackMovements && fallbackMovements.length > 0) {
          movements = fallbackMovements;
        }
      }

      const existingMovement = movements && movements.length > 0 ? movements[0] : null;

      if (newStatus === 'paid') {
        if (existingMovement) {
          // Update existing movement
          await supabase
            .from('cashier_movements')
            .update({
              amount: amount,
              description: `Pagamento de Despesa: ${description} [EXP-${expenseId}]`,
              payment_method: paymentMethod
            })
            .eq('id', existingMovement.id);
        } else {
          // Insert new movement
          await supabase
            .from('cashier_movements')
            .insert([{
              user_id: user.id,
              session_id: activeSession.id,
              type: 'sangria',
              amount: amount,
              description: `Pagamento de Despesa: ${description} [EXP-${expenseId}]`,
              payment_method: paymentMethod
            }]);
        }
      } else if (newStatus === 'pending') {
        if (existingMovement) {
          // Delete existing movement
          await supabase
            .from('cashier_movements')
            .delete()
            .eq('id', existingMovement.id);
        }
      }
    } catch (err) {
      console.error('Erro ao sincronizar movimento de caixa:', err);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    console.log('Submitting expense form...', formData);
    
    const amount = parseFloat(formData.amount);
    if (isNaN(amount) || amount <= 0) {
      alert('Por favor, insira um valor válido para a despesa.');
      return;
    }

    if (formData.status === 'paid' && !activeSession) {
      alert('⚠️ CAIXA FECHADO: Abra o caixa para registrar o pagamento desta despesa.');
      return;
    }

    setIsSaving(true);
    try {
      console.log('Saving expense...', { ...formData, amount });
      const payload: any = {
        description: formData.description,
        amount: amount,
        category: formData.category,
        due_date: formData.due_date,
        status: formData.status,
        is_recurring: formData.is_recurring,
        frequency: formData.is_recurring ? formData.frequency : null,
        payment_method: formData.payment_method,
        user_id: user.id,
        paid_at: formData.status === 'paid' 
          ? (editingExpense && editingExpense.status === 'paid' && editingExpense.paid_at ? editingExpense.paid_at : new Date().toISOString()) 
          : null
      };

      if (editingExpense) {
        console.log('Updating existing expense...', editingExpense.id);
        const { error } = await supabase
          .from('expenses')
          .update(payload)
          .eq('id', editingExpense.id)
          .eq('user_id', user.id);
        if (error) throw error;
        
        await syncCashierMovement(
          editingExpense.id,
          formData.status as 'paid' | 'pending',
          amount,
          formData.description,
          formData.payment_method,
          editingExpense.description,
          editingExpense.amount
        );
      } else {
        console.log('Inserting new expense...');
        const { data: newExpense, error } = await supabase
          .from('expenses')
          .insert([payload])
          .select()
          .single();
        if (error) throw error;

        if (formData.status === 'paid' && activeSession) {
          await syncCashierMovement(
            newExpense.id,
            'paid',
            amount,
            formData.description,
            formData.payment_method
          );
        }
      }
      
      console.log('Expense saved successfully!');
      setIsModalOpen(false);
      setEditingExpense(null);
      resetForm();
      await fetchExpenses();
    } catch (error: any) {
      console.error('Erro ao salvar despesa:', error);
      alert('Erro ao salvar despesa: ' + (error.message || 'Erro desconhecido'));
    } finally {
      setIsSaving(false);
    }
  };

  const resetForm = () => {
    setFormData({
      description: '',
      amount: '',
      category: '',
      due_date: new Date().toISOString().split('T')[0],
      status: 'pending',
      is_recurring: false,
      frequency: 'monthly',
      payment_method: 'cash'
    });
  };

  const handleEdit = (expense: Expense) => {
    setEditingExpense(expense);
    setFormData({
      description: expense.description || '',
      amount: expense.amount.toString(),
      category: expense.category || '',
      due_date: expense.due_date,
      status: expense.status,
      is_recurring: expense.is_recurring,
      frequency: expense.frequency || 'monthly',
      payment_method: expense.payment_method || 'cash'
    });
    setIsModalOpen(true);
  };

  const toggleStatus = async (expense: Expense) => {
    try {
      const newStatus = expense.status === 'paid' ? 'pending' : 'paid';
      
      if (newStatus === 'paid') {
        if (!activeSession) {
          alert('⚠️ CAIXA FECHADO: Abra o caixa para registrar o pagamento da despesa.');
          return;
        }

        await syncCashierMovement(
          expense.id,
          'paid',
          expense.amount,
          expense.description,
          expense.payment_method || 'cash'
        );

        // If recurring, create next expense
        if (expense.is_recurring) {
          const nextDueDate = new Date(expense.due_date);
          if (expense.frequency === 'monthly') nextDueDate.setMonth(nextDueDate.getMonth() + 1);
          else if (expense.frequency === 'weekly') nextDueDate.setDate(nextDueDate.getDate() + 7);
          else if (expense.frequency === 'daily') nextDueDate.setDate(nextDueDate.getDate() + 1);
          else if (expense.frequency === 'yearly') nextDueDate.setFullYear(nextDueDate.getFullYear() + 1);

          await supabase.from('expenses').insert([{
            user_id: user.id,
            description: expense.description,
            amount: expense.amount,
            category: expense.category,
            due_date: nextDueDate.toISOString().split('T')[0],
            status: 'pending',
            is_recurring: true,
            frequency: expense.frequency,
            payment_method: expense.payment_method
          }]);
        }
      } else {
        // Changing to pending, remove movement
        await syncCashierMovement(
          expense.id,
          'pending',
          expense.amount,
          expense.description,
          expense.payment_method || 'cash',
          expense.description,
          expense.amount
        );
      }

      const { error } = await supabase
        .from('expenses')
        .update({ 
          status: newStatus,
          paid_at: newStatus === 'paid' ? new Date().toISOString() : null
        })
        .eq('id', expense.id)
        .eq('user_id', user.id);

      if (error) throw error;
      fetchExpenses();
    } catch (error: any) {
      alert('Erro ao atualizar status: ' + error.message);
    }
  };

  const deleteExpense = async (expense: Expense) => {
    if (!confirm('Tem certeza que deseja excluir esta despesa?')) return;
    try {
      // If it was paid, remove the cashier movement
      if (expense.status === 'paid') {
        await syncCashierMovement(
          expense.id,
          'pending', // 'pending' triggers deletion of the movement
          expense.amount,
          expense.description,
          expense.payment_method || 'cash',
          expense.description,
          expense.amount
        );
      }

      const { error } = await supabase
        .from('expenses')
        .delete()
        .eq('id', expense.id)
        .eq('user_id', user.id);

      if (error) throw error;
      fetchExpenses();
    } catch (error: any) {
      alert('Erro ao excluir despesa: ' + error.message);
    }
  };

  const todayStr = format(new Date(), 'yyyy-MM-dd');
  const allCategories = Array.from(new Set([...categories, ...expenses.map(e => e.category).filter(Boolean)]));

  const activeFiltersCount = [
    statusFilter !== 'all',
    categoryFilter !== 'all',
    recurringFilter !== 'all',
    paymentFilter !== 'all',
    periodFilter !== 'all',
    sortBy !== 'due_desc',
  ].filter(Boolean).length;

  const resetFilters = () => {
    setSearchTerm('');
    setStatusFilter('all');
    setCategoryFilter('all');
    setRecurringFilter('all');
    setPaymentFilter('all');
    setPeriodFilter('all');
    setSortBy('due_desc');
  };

  const filteredExpenses = React.useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    const now = new Date();
    let rangeStart = '';
    let rangeEnd = '';

    if (periodFilter === 'today') {
      rangeStart = todayStr;
      rangeEnd = todayStr;
    } else if (periodFilter === 'week') {
      rangeStart = format(startOfWeek(now, { weekStartsOn: 0 }), 'yyyy-MM-dd');
      rangeEnd = format(endOfWeek(now, { weekStartsOn: 0 }), 'yyyy-MM-dd');
    } else if (periodFilter === 'month') {
      rangeStart = format(startOfMonth(now), 'yyyy-MM-dd');
      rangeEnd = format(endOfMonth(now), 'yyyy-MM-dd');
    } else if (periodFilter === 'custom') {
      rangeStart = dateRange.start;
      rangeEnd = dateRange.end;
    }

    const list = expenses.filter((e) => {
      const matchesSearch =
        !term ||
        e.description.toLowerCase().includes(term) ||
        e.category.toLowerCase().includes(term);

      const isOverdue = e.status === 'pending' && e.due_date < todayStr;
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'overdue' ? isOverdue : e.status === statusFilter);

      const matchesCategory = categoryFilter === 'all' || e.category === categoryFilter;

      const matchesRecurring =
        recurringFilter === 'all' ||
        (recurringFilter === 'recurring' && e.is_recurring) ||
        (recurringFilter === 'one_time' && !e.is_recurring);

      const matchesPayment = paymentFilter === 'all' || e.payment_method === paymentFilter;

      const matchesPeriod =
        periodFilter === 'all' ||
        (!rangeStart || e.due_date >= rangeStart) && (!rangeEnd || e.due_date <= rangeEnd);

      return matchesSearch && matchesStatus && matchesCategory && matchesRecurring && matchesPayment && matchesPeriod;
    });

    return [...list].sort((a, b) => {
      switch (sortBy) {
        case 'due_asc':
          return a.due_date.localeCompare(b.due_date);
        case 'amount_desc':
          return b.amount - a.amount;
        case 'amount_asc':
          return a.amount - b.amount;
        case 'due_desc':
        default:
          return b.due_date.localeCompare(a.due_date);
      }
    });
  }, [expenses, searchTerm, statusFilter, categoryFilter, recurringFilter, paymentFilter, periodFilter, dateRange, sortBy, todayStr]);

  const totalPending = filteredExpenses
    .filter(e => e.status === 'pending')
    .reduce((acc, curr) => acc + curr.amount, 0);

  const totalPaid = filteredExpenses
    .filter(e => e.status === 'paid')
    .reduce((acc, curr) => acc + curr.amount, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-gray-900">Gestão de Despesas</h1>
          <p className="text-gray-500 font-medium">Controle seus custos e saiba seu lucro real.</p>
        </div>
        <button 
          onClick={() => setIsModalOpen(true)}
          className="bg-orange-600 text-white px-6 py-3 rounded-2xl font-bold flex items-center gap-2 hover:bg-orange-700 transition-all shadow-lg shadow-orange-200"
        >
          <Plus className="w-5 h-5" />
          Nova Despesa
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-3xl border border-orange-100 shadow-sm">
          <div className="flex items-center gap-4 mb-2">
            <div className="bg-red-100 p-3 rounded-2xl">
              <AlertCircle className="w-6 h-6 text-red-600" />
            </div>
            <span className="text-gray-500 font-bold">Total Pendente</span>
          </div>
          <p className="text-3xl font-black text-red-600">{formatCurrency(totalPending)}</p>
        </div>
        <div className="bg-white p-6 rounded-3xl border border-orange-100 shadow-sm">
          <div className="flex items-center gap-4 mb-2">
            <div className="bg-green-100 p-3 rounded-2xl">
              <CheckCircle2 className="w-6 h-6 text-green-600" />
            </div>
            <span className="text-gray-500 font-bold">Total Pago</span>
          </div>
          <p className="text-3xl font-black text-green-600">{formatCurrency(totalPaid)}</p>
        </div>
        <div className="bg-white p-6 rounded-3xl border border-orange-100 shadow-sm">
          <div className="flex items-center gap-4 mb-2">
            <div className="bg-orange-100 p-3 rounded-2xl">
              <DollarSign className="w-6 h-6 text-orange-600" />
            </div>
            <span className="text-gray-500 font-bold">Total Geral</span>
          </div>
          <p className="text-3xl font-black text-gray-900">{formatCurrency(totalPending + totalPaid)}</p>
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-orange-100 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-orange-100 space-y-4">
          <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
              <input 
                type="text" 
                placeholder="Buscar despesa por descrição ou categoria..." 
                className="w-full pl-10 pr-10 py-3 bg-orange-50/20 border border-orange-100 rounded-2xl focus:ring-2 focus:ring-orange-500 outline-none"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowFilters(!showFilters)}
                className={`flex items-center gap-2 px-4 py-3 rounded-2xl font-bold text-sm border transition-all ${
                  showFilters || activeFiltersCount > 0
                    ? 'bg-orange-100 text-orange-700 border-orange-200'
                    : 'bg-white text-gray-600 border-orange-100 hover:bg-orange-50'
                }`}
              >
                <Filter className="w-4 h-4" />
                Filtros
                {activeFiltersCount > 0 && (
                  <span className="bg-orange-600 text-white text-xs font-bold px-2 py-0.5 rounded-full">
                    {activeFiltersCount}
                  </span>
                )}
              </button>
              {(activeFiltersCount > 0 || searchTerm) && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="px-3 py-3 text-xs font-bold text-gray-500 hover:text-orange-600 hover:bg-orange-50 rounded-2xl"
                >
                  Limpar
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'all', label: `Todas (${expenses.length})` },
              { id: 'pending', label: `Pendentes (${expenses.filter(e => e.status === 'pending').length})` },
              { id: 'overdue', label: `Vencidas (${expenses.filter(e => e.status === 'pending' && e.due_date < todayStr).length})` },
              { id: 'paid', label: `Pagas (${expenses.filter(e => e.status === 'paid').length})` },
            ].map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => setStatusFilter(chip.id as any)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  statusFilter === chip.id
                    ? 'bg-orange-600 text-white shadow-sm'
                    : 'bg-orange-50 text-gray-600 hover:bg-orange-100'
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>

          {showFilters && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-3 border-t border-orange-50">
              <div>
                <label className="block text-[11px] font-bold text-gray-500 uppercase mb-1">Categoria</label>
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="w-full px-3 py-2 bg-orange-50 rounded-xl text-sm font-medium text-gray-700 outline-none focus:ring-2 focus:ring-orange-500"
                >
                  <option value="all">Todas</option>
                  {allCategories.map(cat => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-gray-500 uppercase mb-1">Recorrência</label>
                <select
                  value={recurringFilter}
                  onChange={(e) => setRecurringFilter(e.target.value as any)}
                  className="w-full px-3 py-2 bg-orange-50 rounded-xl text-sm font-medium text-gray-700 outline-none focus:ring-2 focus:ring-orange-500"
                >
                  <option value="all">Todas</option>
                  <option value="recurring">Recorrentes</option>
                  <option value="one_time">Únicas</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-gray-500 uppercase mb-1">Pagamento</label>
                <select
                  value={paymentFilter}
                  onChange={(e) => setPaymentFilter(e.target.value as any)}
                  className="w-full px-3 py-2 bg-orange-50 rounded-xl text-sm font-medium text-gray-700 outline-none focus:ring-2 focus:ring-orange-500"
                >
                  <option value="all">Todos</option>
                  <option value="cash">Dinheiro</option>
                  <option value="pix">PIX</option>
                  <option value="debit_card">Débito</option>
                  <option value="credit_card">Crédito</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-gray-500 uppercase mb-1">Vencimento</label>
                <select
                  value={periodFilter}
                  onChange={(e) => setPeriodFilter(e.target.value as any)}
                  className="w-full px-3 py-2 bg-orange-50 rounded-xl text-sm font-medium text-gray-700 outline-none focus:ring-2 focus:ring-orange-500"
                >
                  <option value="all">Qualquer data</option>
                  <option value="today">Hoje</option>
                  <option value="week">Esta semana</option>
                  <option value="month">Este mês</option>
                  <option value="custom">Personalizado</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-gray-500 uppercase mb-1">Ordenar por</label>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as any)}
                  className="w-full px-3 py-2 bg-orange-50 rounded-xl text-sm font-medium text-gray-700 outline-none focus:ring-2 focus:ring-orange-500"
                >
                  <option value="due_desc">Vencimento (mais recente)</option>
                  <option value="due_asc">Vencimento (mais próximo)</option>
                  <option value="amount_desc">Maior valor</option>
                  <option value="amount_asc">Menor valor</option>
                </select>
              </div>
              {periodFilter === 'custom' && (
                <div className="sm:col-span-2 lg:col-span-5 flex flex-wrap items-center gap-3 pt-2">
                  <span className="text-xs font-bold text-gray-500 uppercase">De:</span>
                  <input
                    type="date"
                    value={dateRange.start}
                    onChange={(e) => setDateRange(prev => ({ ...prev, start: e.target.value }))}
                    className="px-3 py-1.5 bg-orange-50 rounded-xl text-sm font-medium text-gray-700 outline-none"
                  />
                  <span className="text-xs font-bold text-gray-500 uppercase">Até:</span>
                  <input
                    type="date"
                    value={dateRange.end}
                    onChange={(e) => setDateRange(prev => ({ ...prev, end: e.target.value }))}
                    className="px-3 py-1.5 bg-orange-50 rounded-xl text-sm font-medium text-gray-700 outline-none"
                  />
                </div>
              )}
            </div>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-orange-50/50">
                <th className="px-6 py-4 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Descrição</th>
                <th className="px-6 py-4 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Categoria</th>
                <th className="px-6 py-4 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Vencimento</th>
                <th className="px-6 py-4 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Valor</th>
                <th className="px-6 py-4 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Status</th>
                <th className="px-6 py-4 text-right text-xs font-bold text-gray-500 uppercase tracking-wider">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-orange-50">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center">
                    <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-orange-500 mx-auto"></div>
                  </td>
                </tr>
              ) : filteredExpenses.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-gray-500 font-medium">
                    Nenhuma despesa encontrada.
                  </td>
                </tr>
              ) : (
                filteredExpenses.map((expense) => (
                  <tr key={expense.id} className="hover:bg-orange-50/30 transition-colors">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="text-sm font-bold text-gray-900">{expense.description}</span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="px-3 py-1 bg-orange-100 text-orange-700 rounded-full text-xs font-bold">
                        {expense.category}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-2 text-sm text-gray-600">
                        <Calendar className="w-4 h-4" />
                        {formatDateOnly(expense.due_date)}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="text-sm font-black text-gray-900">{formatCurrency(expense.amount)}</span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <button 
                        onClick={() => toggleStatus(expense)}
                        className={`px-3 py-1 rounded-full text-xs font-bold transition-all ${
                          expense.status === 'paid' 
                            ? 'bg-green-100 text-green-700' 
                            : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {expense.status === 'paid' ? 'Pago' : 'Pendente'}
                      </button>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right space-x-2">
                      <button 
                        onClick={() => handleEdit(expense)}
                        className="p-2 text-orange-600 hover:bg-orange-50 rounded-xl transition-all"
                      >
                        <Edit2 className="w-5 h-5" />
                      </button>
                      <button 
                        onClick={() => deleteExpense(expense)}
                        className="p-2 text-red-600 hover:bg-red-50 rounded-xl transition-all"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl p-8 space-y-6 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center">
              <h3 className="text-2xl font-black text-gray-900">{editingExpense ? 'Editar Despesa' : 'Nova Despesa'}</h3>
              <button onClick={() => { setIsModalOpen(false); setEditingExpense(null); resetForm(); }} className="p-2 hover:bg-gray-100 rounded-full transition-all">
                <X className="w-6 h-6 text-gray-400" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1">
                <label className="text-sm font-bold text-gray-700">Descrição</label>
                <input 
                  required
                  type="text" 
                  className="w-full px-4 py-3 bg-orange-50 border-none rounded-2xl focus:ring-2 focus:ring-orange-500 outline-none"
                  value={formData.description || ''}
                  onChange={e => setFormData({...formData, description: e.target.value})}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-sm font-bold text-gray-700">Valor</label>
                  <input 
                    required
                    type="text" 
                    className="w-full px-4 py-3 bg-orange-50 border-none rounded-2xl focus:ring-2 focus:ring-orange-500 outline-none"
                    value={formatCurrencyInput(formData.amount)}
                    onChange={e => setFormData({...formData, amount: parseCurrencyInput(e.target.value)})}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-sm font-bold text-gray-700">Vencimento</label>
                  <input 
                    required
                    type="date" 
                    className="w-full px-4 py-3 bg-orange-50 border-none rounded-2xl focus:ring-2 focus:ring-orange-500 outline-none"
                    value={formData.due_date || ''}
                    onChange={e => setFormData({...formData, due_date: e.target.value})}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-sm font-bold text-gray-700">Categoria</label>
                  <select 
                    required
                    className="w-full px-4 py-3 bg-orange-50 border-none rounded-2xl focus:ring-2 focus:ring-orange-500 outline-none"
                    value={formData.category || ''}
                    onChange={e => setFormData({...formData, category: e.target.value})}
                  >
                    <option value="">Selecione...</option>
                    {categories.map(cat => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-sm font-bold text-gray-700">Pagamento</label>
                  <select 
                    required
                    className="w-full px-4 py-3 bg-orange-50 border-none rounded-2xl focus:ring-2 focus:ring-orange-500 outline-none"
                    value={formData.payment_method || 'cash'}
                    onChange={e => setFormData({...formData, payment_method: e.target.value as any})}
                  >
                    <option value="cash">Dinheiro</option>
                    <option value="pix">PIX</option>
                    <option value="debit_card">Débito</option>
                    <option value="credit_card">Crédito</option>
                  </select>
                </div>
              </div>

              <div className="p-4 bg-orange-50 rounded-2xl space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Repeat className="w-5 h-5 text-orange-600" />
                    <label htmlFor="isRecurring" className="text-sm font-bold text-gray-700">Recorrente?</label>
                  </div>
                  <input 
                    type="checkbox" 
                    id="isRecurring"
                    className="w-5 h-5 rounded border-orange-200 text-orange-600 focus:ring-orange-500"
                    checked={formData.is_recurring}
                    onChange={e => setFormData({...formData, is_recurring: e.target.checked})}
                  />
                </div>

                {formData.is_recurring && (
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-gray-500 uppercase">Frequência</label>
                    <select 
                      className="w-full px-4 py-2 bg-white border border-orange-100 rounded-xl focus:ring-2 focus:ring-orange-500 outline-none text-sm"
                      value={formData.frequency || 'monthly'}
                      onChange={e => setFormData({...formData, frequency: e.target.value as any})}
                    >
                      <option value="daily">Diário</option>
                      <option value="weekly">Semanal</option>
                      <option value="monthly">Mensal</option>
                      <option value="yearly">Anual</option>
                    </select>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 pt-2">
                <input 
                  type="checkbox" 
                  id="isPaid"
                  className="w-5 h-5 rounded border-orange-200 text-orange-600 focus:ring-orange-500"
                  checked={formData.status === 'paid'}
                  onChange={e => setFormData({...formData, status: e.target.checked ? 'paid' : 'pending'})}
                />
                <label htmlFor="isPaid" className="text-sm font-bold text-gray-700">Já está pago?</label>
              </div>

              <button 
                type="submit"
                disabled={isSaving}
                className="w-full bg-orange-600 text-white font-black py-4 rounded-2xl hover:bg-orange-700 transition-all shadow-lg shadow-orange-200 disabled:opacity-50"
              >
                {isSaving ? 'Salvando...' : editingExpense ? 'Salvar Alterações' : 'Cadastrar Despesa'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
