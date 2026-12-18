export const formatCurrency = (value: number) => {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value);
};

export const formatCurrencyInput = (value: string | number) => {
  if (value === undefined || value === null) return '';
  
  // Se for número, converte para string com 2 casas decimais
  const stringValue = typeof value === 'number' ? value.toFixed(2) : String(value);
  
  // Remove tudo que não for número
  const numbers = stringValue.replace(/\D/g, '');
  
  if (!numbers) return '';
  
  // Converte para número e divide por 100 para ter os centavos
  const amount = Number(numbers) / 100;
  
  // Formata para o padrão BRL
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(amount);
};

export const parseCurrencyInput = (value: string) => {
  if (!value) return 0;
  // Remove tudo que não for número e divide por 100
  return Number(value.replace(/\D/g, '')) / 100;
};

export const formatDate = (date: any) => {
  if (!date) return '';
  const d = date?.toDate ? date.toDate() : new Date(date);
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
};

/** Formats a date-only string (yyyy-MM-dd) without UTC timezone shifting. */
export const formatDateOnly = (date: any) => {
  if (!date) return '';
  const str = String(date).trim();
  const match = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    return `${match[3]}/${match[2]}/${match[1]}`;
  }
  const d = date?.toDate ? date.toDate() : new Date(date);
  if (isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(d);
};

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  cash: 'Dinheiro',
  pix: 'PIX',
  credit_card: 'Crédito',
  debit_card: 'Débito',
  multiple: 'Múltiplos',
};

export const getPaymentMethodLabel = (method?: string) => {
  if (!method) return 'Não informado';
  return PAYMENT_METHOD_LABELS[method] || method;
};
