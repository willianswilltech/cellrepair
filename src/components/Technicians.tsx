import React, { useState, useEffect } from 'react';
import { 
  Plus, 
  Search, 
  Trash2, 
  User, 
  Phone, 
  Percent, 
  X,
  Edit2
} from 'lucide-react';
import { supabase } from '../supabase';

interface Technician {
  id: string;
  name: string;
  phone: string;
  commission_percentage: number;
  created_at: string;
}

export default function Technicians({ user }: { user: any }) {
  const [technicians, setTechnicians] = useState<Technician[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTech, setEditingTech] = useState<Technician | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState<'name_asc' | 'commission_desc' | 'commission_asc'>('name_asc');
  const [isSaving, setIsSaving] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    commission_percentage: '10'
  });

  useEffect(() => {
    fetchTechnicians();
  }, []);

  const fetchTechnicians = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('technicians')
        .select('*')
        .eq('user_id', user.id)
        .order('name');

      if (error) throw error;
      setTechnicians(data || []);
    } catch (error) {
      console.error('Error fetching technicians:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const payload = {
        name: formData.name,
        phone: formData.phone,
        commission_percentage: parseFloat(formData.commission_percentage) || 0,
      };

      if (editingTech) {
        const { error } = await supabase
          .from('technicians')
          .update(payload)
          .eq('id', editingTech.id)
          .eq('user_id', user.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('technicians')
          .insert([{
            ...payload,
            user_id: user.id
          }]);
        if (error) throw error;
      }
      
      setIsModalOpen(false);
      setEditingTech(null);
      setFormData({
        name: '',
        phone: '',
        commission_percentage: '10'
      });
      fetchTechnicians();
    } catch (error: any) {
      alert('Erro ao salvar técnico: ' + error.message);
    } finally {
      setIsSaving(false);
    }
  };

  const deleteTechnician = async (id: string) => {
    if (!confirm('Tem certeza que deseja excluir este técnico?')) return;
    try {
      const { error } = await supabase
        .from('technicians')
        .delete()
        .eq('id', id)
        .eq('user_id', user.id);

      if (error) throw error;
      fetchTechnicians();
    } catch (error: any) {
      alert('Erro ao excluir técnico: ' + error.message);
    }
  };

  const filteredTechnicians = React.useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    const list = technicians.filter(t =>
      !term ||
      t.name.toLowerCase().includes(term) ||
      (t.phone && t.phone.toLowerCase().includes(term))
    );
    return [...list].sort((a, b) => {
      if (sortBy === 'commission_desc') return (b.commission_percentage || 0) - (a.commission_percentage || 0);
      if (sortBy === 'commission_asc') return (a.commission_percentage || 0) - (b.commission_percentage || 0);
      return a.name.localeCompare(b.name);
    });
  }, [technicians, searchTerm, sortBy]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-gray-900">Gestão de Técnicos</h1>
          <p className="text-gray-500 font-medium">Cadastre sua equipe e gerencie comissões.</p>
        </div>
        <button 
          onClick={() => {
            setEditingTech(null);
            setFormData({ name: '', phone: '', commission_percentage: '10' });
            setIsModalOpen(true);
          }}
          className="bg-orange-600 text-white px-6 py-3 rounded-2xl font-bold flex items-center gap-2 hover:bg-orange-700 transition-all shadow-lg shadow-orange-200"
        >
          <Plus className="w-5 h-5" />
          Novo Técnico
        </button>
      </div>

      <div className="bg-white rounded-3xl border border-orange-100 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-orange-100 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
            <input 
              type="text" 
              placeholder="Buscar técnico por nome ou telefone..." 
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
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="px-4 py-3 bg-orange-50/40 border border-orange-100 rounded-2xl text-sm font-semibold text-gray-700 outline-none focus:ring-2 focus:ring-orange-500"
          >
            <option value="name_asc">Ordem: Nome (A–Z)</option>
            <option value="commission_desc">Maior comissão</option>
            <option value="commission_asc">Menor comissão</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-orange-50/50">
                <th className="px-6 py-4 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Nome</th>
                <th className="px-6 py-4 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Telefone</th>
                <th className="px-6 py-4 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Comissão (%)</th>
                <th className="px-6 py-4 text-right text-xs font-bold text-gray-500 uppercase tracking-wider">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-orange-50">
              {isLoading ? (
                <tr>
                  <td colSpan={4} className="px-6 py-12 text-center">
                    <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-orange-500 mx-auto"></div>
                  </td>
                </tr>
              ) : filteredTechnicians.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-6 py-12 text-center text-gray-500 font-medium">
                    Nenhum técnico cadastrado.
                  </td>
                </tr>
              ) : (
                filteredTechnicians.map((tech) => (
                  <tr key={tech.id} className="hover:bg-orange-50/30 transition-colors">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-3">
                        <div className="bg-orange-100 p-2 rounded-xl">
                          <User className="w-5 h-5 text-orange-600" />
                        </div>
                        <span className="text-sm font-bold text-gray-900">{tech.name}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-2 text-sm text-gray-600">
                        <Phone className="w-4 h-4" />
                        {tech.phone || 'N/A'}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="px-3 py-1 bg-green-100 text-green-700 rounded-full text-xs font-bold">
                        {tech.commission_percentage}%
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right space-x-1">
                      <button 
                        onClick={() => {
                          setEditingTech(tech);
                          setFormData({
                            name: tech.name || '',
                            phone: tech.phone || '',
                            commission_percentage: String(tech.commission_percentage ?? 10)
                          });
                          setIsModalOpen(true);
                        }}
                        className="p-2 text-blue-600 hover:bg-blue-50 rounded-xl transition-all"
                        title="Editar Técnico"
                      >
                        <Edit2 className="w-5 h-5" />
                      </button>
                      <button 
                        onClick={() => deleteTechnician(tech.id)}
                        className="p-2 text-red-600 hover:bg-red-50 rounded-xl transition-all"
                        title="Excluir Técnico"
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
          <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl p-8 space-y-6">
            <div className="flex justify-between items-center">
              <h3 className="text-2xl font-black text-gray-900">{editingTech ? 'Editar Técnico' : 'Novo Técnico'}</h3>
              <button onClick={() => { setIsModalOpen(false); setEditingTech(null); }} className="p-2 hover:bg-gray-100 rounded-full transition-all">
                <X className="w-6 h-6 text-gray-400" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1">
                <label className="text-sm font-bold text-gray-700">Nome Completo</label>
                <input 
                  required
                  type="text" 
                  className="w-full px-4 py-3 bg-orange-50 border-none rounded-2xl focus:ring-2 focus:ring-orange-500 outline-none"
                  value={formData.name || ''}
                  onChange={e => setFormData({...formData, name: e.target.value})}
                />
              </div>

              <div className="space-y-1">
                <label className="text-sm font-bold text-gray-700">Telefone</label>
                <input 
                  type="text" 
                  className="w-full px-4 py-3 bg-orange-50 border-none rounded-2xl focus:ring-2 focus:ring-orange-500 outline-none"
                  value={formData.phone || ''}
                  onChange={e => setFormData({...formData, phone: e.target.value})}
                />
              </div>

              <div className="space-y-1">
                <label className="text-sm font-bold text-gray-700">Comissão (%)</label>
                <div className="relative">
                  <Percent className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
                  <input 
                    required
                    type="number" 
                    className="w-full px-4 py-3 bg-orange-50 border-none rounded-2xl focus:ring-2 focus:ring-orange-500 outline-none"
                    value={formData.commission_percentage || ''}
                    onChange={e => setFormData({...formData, commission_percentage: e.target.value})}
                  />
                </div>
              </div>

              <button 
                disabled={isSaving}
                className="w-full bg-orange-600 text-white font-black py-4 rounded-2xl hover:bg-orange-700 transition-all shadow-lg shadow-orange-200 disabled:opacity-50"
              >
                {isSaving ? 'Salvando...' : (editingTech ? 'Salvar Alterações' : 'Cadastrar Técnico')}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
