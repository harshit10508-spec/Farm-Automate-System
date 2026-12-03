import { useState, useEffect, useCallback } from 'react';
import { Plus, Pencil, Trash2, Sprout, MapPin } from 'lucide-react';
import api, { getApiErrorMessage } from '../api/client';
import { StatusBadge } from '../components/StatusBadge';
import { Modal } from '../components/Modal';
import { LocalizedContent } from '../context/LanguageContext';

export default function FarmManagementPage() {
  const [farms, setFarms] = useState([]);
  const [fields, setFields] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  const [farmModal, setFarmModal] = useState(false);
  const [editingFarm, setEditingFarm] = useState(null);
  const [farmForm, setFarmForm] = useState({
    name: '',
    location: '',
    landArea: '',
    areaUnit: 'acres',
    description: '',
  });

  const [fieldModal, setFieldModal] = useState(false);
  const [editingField, setEditingField] = useState(null);
  const [fieldForm, setFieldForm] = useState({
    farmId: '',
    name: '',
    zoneName: '',
    cropName: '',
    soilType: 'Loamy',
    plantingDate: new Date().toISOString().slice(0, 10),
    area: 1,
    minMoistureThreshold: 30,
    maxMoistureThreshold: 70,
    irrigationMode: 'automatic',
  });

  const loadData = useCallback(async () => {
    try {
      const res = await api.get('/farms');
      setFarms(res.data.farms || []);
      setFields(res.data.fields || []);
      setError('');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load farms.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openNewFarm = () => {
    setEditingFarm(null);
    setFarmForm({
      name: '',
      location: '',
      landArea: '',
      areaUnit: 'acres',
      description: '',
    });
    setFarmModal(true);
  };

  const openEditFarm = (farm) => {
    setEditingFarm(farm);
    setFarmForm({
      name: farm.name,
      location: farm.location,
      landArea: farm.landArea,
      areaUnit: farm.areaUnit || 'acres',
      description: farm.description || '',
    });
    setFarmModal(true);
  };

  const handleSaveFarm = async (e) => {
    e.preventDefault();
    setError('');
    setMsg('');
    try {
      if (editingFarm) {
        const res = await api.put(`/farms/${editingFarm.id}`, farmForm);
        setMsg(res.data.message);
      } else {
        const res = await api.post('/farms', farmForm);
        setMsg(res.data.message);
      }
      setFarmModal(false);
      await loadData();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const handleDeleteFarm = async (id) => {
    if (
      !window.confirm(
        'Delete this farm and all its associated fields/sensors?'
      )
    ) {
      return;
    }
    try {
      const res = await api.delete(`/farms/${id}`);
      setMsg(res.data.message);
      await loadData();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const openNewField = () => {
    setEditingField(null);
    setFieldForm({
      farmId: farms[0]?.id ? String(farms[0].id) : '',
      name: '',
      zoneName: '',
      cropName: '',
      soilType: 'Loamy',
      plantingDate: new Date().toISOString().slice(0, 10),
      area: 1,
      minMoistureThreshold: 30,
      maxMoistureThreshold: 70,
      irrigationMode: 'automatic',
    });
    setFieldModal(true);
  };

  const openEditField = (field) => {
    setEditingField(field);
    setFieldForm({
      farmId: String(field.farm?.id || field.farmId || ''),
      name: field.name,
      zoneName: field.zoneName || field.name,
      cropName: field.cropName,
      soilType: field.soilType || 'Loamy',
      plantingDate: field.plantingDate
        ? new Date(field.plantingDate).toISOString().slice(0, 10)
        : new Date().toISOString().slice(0, 10),
      area: field.area || 1,
      minMoistureThreshold: field.minMoistureThreshold,
      maxMoistureThreshold: field.maxMoistureThreshold,
      irrigationMode: field.irrigationMode,
    });
    setFieldModal(true);
  };

  const handleSaveField = async (e) => {
    e.preventDefault();
    setError('');
    setMsg('');
    try {
      if (editingField) {
        const res = await api.put(
          `/farms/fields/${editingField.id}`,
          fieldForm
        );
        setMsg(res.data.message);
      } else {
        const res = await api.post('/farms/fields', fieldForm);
        setMsg(res.data.message);
      }
      setFieldModal(false);
      await loadData();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const handleDeleteField = async (id) => {
    if (!window.confirm('Delete this field and its associated sensors?')) return;
    try {
      const res = await api.delete(`/farms/fields/${id}`);
      setMsg(res.data.message);
      await loadData();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const handleLoadSample = async () => {
    try {
      const res = await api.post('/farms/sample-setup');
      setMsg(res.data.message);
      await loadData();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  return (
    <LocalizedContent>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-600">
            Manage your farms, fields, crop profiles, soil types, and moisture
            thresholds.
          </div>
          <div className="flex flex-wrap gap-2">
            {farms.length === 0 && (
              <button
                type="button"
                onClick={handleLoadSample}
                className="btn-secondary text-xs"
              >
                Load Sample Farm Data
              </button>
            )}
            <button
              type="button"
              onClick={openNewFarm}
              className="btn-secondary text-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Farm
            </button>
            <button
              type="button"
              disabled={farms.length === 0}
              onClick={openNewField}
              className="btn-primary text-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Field / Zone
            </button>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
            {error}
          </div>
        )}
        {msg && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">
            {msg}
          </div>
        )}

        {loading ? (
          <div className="card p-8 text-center text-sm text-slate-500">
            Loading farms and fields...
          </div>
        ) : (
          <>
            {/* Farms List */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {farms.map((farm) => (
                <div key={farm.id} className="card p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">
                        {farm.name}
                      </h3>
                      <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                        <MapPin className="w-3 h-3" />
                        {farm.location}
                      </p>
                    </div>
                    <StatusBadge
                      label={`${farm.landArea} ${farm.areaUnit}`}
                      variant="success"
                    />
                  </div>
                  {farm.description && (
                    <p className="text-xs text-slate-600">{farm.description}</p>
                  )}
                  <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => openEditFarm(farm)}
                      className="btn-secondary text-xs py-1 px-2.5"
                    >
                      <Pencil className="w-3 h-3" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteFarm(farm.id)}
                      className="btn-secondary text-xs py-1 px-2.5 text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="w-3 h-3" />
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Fields Table */}
            <div className="card p-5 space-y-4">
              <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <Sprout className="w-4 h-4 text-emerald-600" />
                Fields &amp; Crop Zones ({fields.length})
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600 border-y border-slate-200">
                    <tr>
                      <th className="py-2.5 px-3 font-medium">Field / Zone</th>
                      <th className="py-2.5 px-3 font-medium">Farm</th>
                      <th className="py-2.5 px-3 font-medium">Crop &amp; Soil</th>
                      <th className="py-2.5 px-3 font-medium">Planted</th>
                      <th className="py-2.5 px-3 font-medium">Thresholds</th>
                      <th className="py-2.5 px-3 font-medium">Mode</th>
                      <th className="py-2.5 px-3 font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {fields.length === 0 ? (
                      <tr>
                        <td
                          colSpan={7}
                          className="py-6 text-center text-slate-500"
                        >
                          No fields configured. Add a farm first, then add
                          fields.
                        </td>
                      </tr>
                    ) : (
                      fields.map((f) => (
                        <tr key={f.id} className="hover:bg-slate-50">
                          <td className="py-2.5 px-3">
                            <div className="font-medium text-slate-900">
                              {f.name}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {f.zoneName}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-slate-700">
                            {f.farm?.name || 'Farm'}
                          </td>
                          <td className="py-2.5 px-3 text-slate-700">
                            {f.cropName} • {f.soilType}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600">
                            {f.plantingDate
                              ? new Date(f.plantingDate).toLocaleDateString()
                              : 'N/A'}
                          </td>
                          <td className="py-2.5 px-3 text-slate-700">
                            {f.minMoistureThreshold}% –{' '}
                            {f.maxMoistureThreshold}%
                          </td>
                          <td className="py-2.5 px-3 capitalize">
                            <StatusBadge
                              label={f.irrigationMode}
                              variant="neutral"
                            />
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => openEditField(f)}
                                className="text-slate-600 hover:text-emerald-700 cursor-pointer"
                                title="Edit field"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteField(f.id)}
                                className="text-slate-600 hover:text-red-600 cursor-pointer"
                                title="Delete field"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {/* Farm Modal */}
        <Modal
          open={farmModal}
          onClose={() => setFarmModal(false)}
          title={editingFarm ? 'Edit Farm' : 'Add New Farm'}
        >
          <form onSubmit={handleSaveFarm} className="space-y-3">
            <div>
              <label className="label-text">Farm Name</label>
              <input
                type="text"
                required
                value={farmForm.name}
                onChange={(e) =>
                  setFarmForm((p) => ({ ...p, name: e.target.value }))
                }
                className="input-field"
                placeholder="Green Valley Farm"
              />
            </div>
            <div>
              <label className="label-text">Location</label>
              <input
                type="text"
                required
                value={farmForm.location}
                onChange={(e) =>
                  setFarmForm((p) => ({ ...p, location: e.target.value }))
                }
                className="input-field"
                placeholder="Pune, Maharashtra"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label-text">Land Area</label>
                <input
                  type="number"
                  step="0.1"
                  min="0.1"
                  required
                  value={farmForm.landArea}
                  onChange={(e) =>
                    setFarmForm((p) => ({ ...p, landArea: e.target.value }))
                  }
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Unit</label>
                <select
                  value={farmForm.areaUnit}
                  onChange={(e) =>
                    setFarmForm((p) => ({ ...p, areaUnit: e.target.value }))
                  }
                  className="input-field"
                >
                  <option value="acres">Acres</option>
                  <option value="hectares">Hectares</option>
                </select>
              </div>
            </div>
            <div>
              <label className="label-text">Description</label>
              <textarea
                rows={2}
                value={farmForm.description}
                onChange={(e) =>
                  setFarmForm((p) => ({ ...p, description: e.target.value }))
                }
                className="input-field"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setFarmModal(false)}
                className="btn-secondary text-xs"
              >
                Cancel
              </button>
              <button type="submit" className="btn-primary text-xs">
                Save Farm
              </button>
            </div>
          </form>
        </Modal>

        {/* Field Modal */}
        <Modal
          open={fieldModal}
          onClose={() => setFieldModal(false)}
          title={editingField ? 'Edit Field / Zone' : 'Add Field / Zone'}
        >
          <form onSubmit={handleSaveField} className="space-y-3">
            {!editingField && (
              <div>
                <label className="label-text">Parent Farm</label>
                <select
                  required
                  value={fieldForm.farmId}
                  onChange={(e) =>
                    setFieldForm((p) => ({ ...p, farmId: e.target.value }))
                  }
                  className="input-field"
                >
                  {farms.map((farm) => (
                    <option key={farm.id} value={farm.id}>
                      {farm.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label-text">Field Name</label>
                <input
                  type="text"
                  required
                  value={fieldForm.name}
                  onChange={(e) =>
                    setFieldForm((p) => ({ ...p, name: e.target.value }))
                  }
                  className="input-field"
                  placeholder="North Wheat Plot"
                />
              </div>
              <div>
                <label className="label-text">Security Zone Label</label>
                <input
                  type="text"
                  value={fieldForm.zoneName}
                  onChange={(e) =>
                    setFieldForm((p) => ({ ...p, zoneName: e.target.value }))
                  }
                  className="input-field"
                  placeholder="Zone A"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label-text">Crop Name</label>
                <input
                  type="text"
                  required
                  value={fieldForm.cropName}
                  onChange={(e) =>
                    setFieldForm((p) => ({ ...p, cropName: e.target.value }))
                  }
                  className="input-field"
                  placeholder="Wheat"
                />
              </div>
              <div>
                <label className="label-text">Soil Type</label>
                <select
                  value={fieldForm.soilType}
                  onChange={(e) =>
                    setFieldForm((p) => ({ ...p, soilType: e.target.value }))
                  }
                  className="input-field"
                >
                  <option value="Loamy">Loamy</option>
                  <option value="Clay">Clay</option>
                  <option value="Sandy">Sandy</option>
                  <option value="Silty">Silty</option>
                  <option value="Black Cotton">Black Cotton</option>
                  <option value="Red Laterite">Red Laterite</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label-text">Planting Date</label>
                <input
                  type="date"
                  value={fieldForm.plantingDate}
                  onChange={(e) =>
                    setFieldForm((p) => ({
                      ...p,
                      plantingDate: e.target.value,
                    }))
                  }
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Irrigation Mode</label>
                <select
                  value={fieldForm.irrigationMode}
                  onChange={(e) =>
                    setFieldForm((p) => ({
                      ...p,
                      irrigationMode: e.target.value,
                    }))
                  }
                  className="input-field"
                >
                  <option value="automatic">Automatic</option>
                  <option value="manual">Manual</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label-text">Min Moisture % (Start)</label>
                <input
                  type="number"
                  min="5"
                  max="80"
                  value={fieldForm.minMoistureThreshold}
                  onChange={(e) =>
                    setFieldForm((p) => ({
                      ...p,
                      minMoistureThreshold: Number(e.target.value),
                    }))
                  }
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Max Moisture % (Stop)</label>
                <input
                  type="number"
                  min="15"
                  max="95"
                  value={fieldForm.maxMoistureThreshold}
                  onChange={(e) =>
                    setFieldForm((p) => ({
                      ...p,
                      maxMoistureThreshold: Number(e.target.value),
                    }))
                  }
                  className="input-field"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setFieldModal(false)}
                className="btn-secondary text-xs"
              >
                Cancel
              </button>
              <button type="submit" className="btn-primary text-xs">
                Save Field
              </button>
            </div>
          </form>
        </Modal>
      </div>
    </LocalizedContent>
  );
}
