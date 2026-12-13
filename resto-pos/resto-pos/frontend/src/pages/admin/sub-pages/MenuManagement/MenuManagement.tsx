import { apiFetch as fetch, getPrincipal, sessionCommandId } from '../../../../utils/apiFetch';
import React, { useState, useEffect, useRef } from 'react';
import './MenuManagement.css';
import { Plus, Edit2, Trash2, X, ImagePlus, Video, Search, Star } from 'lucide-react';
import * as Icons from 'lucide-react';
import imageCompression from 'browser-image-compression';
import { API_URL } from '../../../../config';

const AVAILABLE_ICONS = [
  'Utensils', 'Pizza', 'Coffee', 'Fish', 'Beef', 'Soup', 'Croissant', 'Carrot',
  'Apple', 'Banana', 'Beer', 'CakeSlice', 'Candy', 'Cherry', 'ChefHat', 'Citrus',
  'CupSoda', 'Donut', 'Drumstick', 'Flame', 'GlassWater', 'Grape', 'HotDog',
  'IceCream', 'Leaf', 'Martini', 'Milk', 'Mushroom', 'Nut', 'Package',
  'Popsicle', 'Salad', 'Sandwich', 'Wheat', 'Wine'
];

const DynamicIcon = ({ name, size = 18 }: { name: string, size?: number }) => {
  const IconComponent = (Icons as any)[name];
  if (!IconComponent) return <Icons.Utensils size={size} />;
  return <IconComponent size={size} />;
};

export default function MenuManagement() {
  const [menuItems, setMenuItems] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [activeCategory, setActiveCategory] = useState('all');
  const [activeFilter, setActiveFilter] = useState<'all' | 'veg' | 'nonveg'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeMediaIndex, setActiveMediaIndex] = useState(0);

  const [hoveredCategory, setHoveredCategory] = useState<string | null>(null);
  const [selectedCategoryDetails, setSelectedCategoryDetails] = useState<any>(null);

  const [selectedImageFile, setSelectedImageFile] = useState<File | null>(null);
  const [selectedModelFile, setSelectedModelFile] = useState<File | null>(null);
  const [selectedCategoryIcon, setSelectedCategoryIcon] = useState('Utensils');

  const [isAddCategoryOpen, setIsAddCategoryOpen] = useState(false);
  const [isAddItemOpen, setIsAddItemOpen] = useState(false);
  const [selectedItemDetails, setSelectedItemDetails] = useState<any>(null);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [viewingItem, setViewingItem] = useState<any>(null);

  const [chartPeriod, setChartPeriod] = useState('This Week');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  const [ingredientRows, setIngredientRows] = useState<{ id: string, name: string, weight: string }[]>([]);

  const [itemWeeklyStats, setItemWeeklyStats] = useState<any[]>([
    { day: 'Mon', count: 0 }, { day: 'Tue', count: 0 }, { day: 'Wed', count: 0 },
    { day: 'Thu', count: 0 }, { day: 'Fri', count: 0 }, { day: 'Sat', count: 0 }, { day: 'Sun', count: 0 }
  ]);

  const restaurantId = getPrincipal()?.restaurantId || "";

  const fetchData = async () => {
    try {
      const menuRes = await fetch(`${API_URL}/menu/${restaurantId}`);
      const menuData = await menuRes.json();
      if (menuData.ok) setMenuItems(menuData.items);

      const catRes = await fetch(`${API_URL}/categories/${restaurantId}`);
      const catData = await catRes.json();
      if (catData.ok) setCategories(catData.categories);
    } catch (e) {
      console.error("Failed to fetch data:", e);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    const fetchItemAnalytics = async () => {
      if (!isDetailsOpen || !viewingItem) return;
      try {
        const res = await fetch(`${API_URL}/analytics/item/${restaurantId}/${encodeURIComponent(viewingItem.name)}?period=${encodeURIComponent(chartPeriod)}`);
        const data = await res.json();
        if (data.ok && data.chartData) {
          setItemWeeklyStats(data.chartData);
        }
      } catch (err) {
        console.error("Could not load item sales history:", err);
      }
    };
    fetchItemAnalytics();
  }, [isDetailsOpen, viewingItem, restaurantId, chartPeriod]);

  const addIngredientRow = () => {
    setIngredientRows([...ingredientRows, { id: Math.random().toString(), name: '', weight: '' }]);
  };

  const updateIngredient = (id: string, field: 'name' | 'weight', value: string) => {
    setIngredientRows(ingredientRows.map(row => row.id === id ? { ...row, [field]: value } : row));
  };

  const removeIngredient = (id: string) => {
    setIngredientRows(ingredientRows.filter(row => row.id !== id));
  };

  const handleSaveCategory = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);

    const isEdit = !!selectedCategoryDetails;
    const url = isEdit
      ? `${API_URL}/categories/${restaurantId}/${selectedCategoryDetails.id}`
      : `${API_URL}/categories/${restaurantId}`;

    try {
      const res = await fetch(url, {
        method: isEdit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formData.get('name'),
          icon: formData.get('icon'),
          priority: formData.get('priority')
        })
      });
      const data = await res.json();
      if (data.ok) {
        setIsAddCategoryOpen(false);
        setSelectedCategoryDetails(null);
        setSelectedCategoryIcon('Utensils');
        fetchData();
      }
    } catch (err) {
      console.error("Error saving category:", err);
    }
  };

  const handleDeleteCategory = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (window.confirm("Are you sure you want to delete this category?")) {
      try {
        await fetch(`${API_URL}/categories/${restaurantId}/${id}`, { method: 'DELETE' });
        setCategories(prev => prev.filter(cat => cat.id !== id));
        if (activeCategory === id) setActiveCategory('all');
      } catch (err) { console.error(err); }
    }
  };

  const pendingMedia = useRef<{ target: string; commandId: string } | null>(null);
  const handleSaveItem = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);

    if (selectedImageFile) {
      const options = { maxSizeMB: 0.5, maxWidthOrHeight: 1024, useWebWorker: true, fileType: 'image/webp' };
      try {
        const compressedBlob = await imageCompression(selectedImageFile, options);
        const webpFile = new File([compressedBlob], "menu-item.webp", { type: "image/webp" });
        formData.append('image', webpFile);
      } catch (error) {
        formData.append('image', selectedImageFile);
      }
    }

    if (selectedModelFile) {
      formData.append('model', selectedModelFile);
    }

    const cleanIngredients = ingredientRows.filter(r => r.name.trim() !== '');
    formData.append('ingredients', JSON.stringify(cleanIngredients));

    const isEdit = !!selectedItemDetails;
    const target = selectedItemDetails?.id || 'new';
    const previous = pendingMedia.current;
    const commandId = previous && previous.target === target ? previous.commandId : sessionCommandId();
    pendingMedia.current = { target, commandId };
    formData.append('commandId', commandId);
    const url = isEdit
      ? `${API_URL}/menu/${restaurantId}/${selectedItemDetails.id}`
      : `${API_URL}/menu/${restaurantId}`;

    try {
      const res = await fetch(url, {
        method: isEdit ? 'PUT' : 'POST',
        body: formData
      });
      const data = await res.json();

      if (data.ok) {
        pendingMedia.current = null;
        setIsAddItemOpen(false);
        setSelectedItemDetails(null);
        setSelectedImageFile(null);
        setSelectedModelFile(null);
        setIngredientRows([]);
        fetchData();
      }
    } catch (err) {
      console.error("Error saving item:", err);
    }
  };

  const handleDeleteItem = async (id: string) => {
    if (window.confirm("Are you sure you want to delete this item from the menu?")) {
      try {
        await fetch(`${API_URL}/menu/${restaurantId}/${id}`, { method: 'DELETE' });
        setMenuItems(prev => prev.filter(item => item.id !== id));
      } catch (err) { console.error(err); }
    }
  };

  const handleToggleStock = async (item: any) => {
    const newStatus = !item.inStock;
    try {
      await fetch(`${API_URL}/menu/${restaurantId}/${item.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ inStock: newStatus })
      });
    setMenuItems(prev => prev.map(i => i.id === item.id ? { ...i, inStock: newStatus } : i));
    } catch (err) { console.error(err); }
  };

  const allCategory = { id: 'all', name: 'All', icon: 'LayoutGrid' };
  const sortedCategories = [...categories].sort((a, b) => (a.priority || 99) - (b.priority || 99));
  const displayCategories = [allCategory, ...sortedCategories];

  const categoriesWithCounts = displayCategories.map(cat => {
    if (cat.id === 'all') return { ...cat, itemCount: menuItems.length };
    return { ...cat, itemCount: menuItems.filter(item => item.category === cat.id).length };
  });

  const filteredItems = menuItems.filter(item => {
    const matchesCategory = activeCategory === 'all' || item.category === activeCategory;
    const matchesVeg = activeFilter === 'all' || (activeFilter === 'veg' ? item.isVeg : !item.isVeg);
    const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesVeg && matchesSearch;
  });

  const maxData = Math.max(...itemWeeklyStats.map(d => d.count), 0);
  const yAxisMax = Math.max(50, Math.ceil(maxData / 50) * 50);
  const yLabels = [yAxisMax, yAxisMax * 0.8, yAxisMax * 0.6, yAxisMax * 0.4, yAxisMax * 0.2, 0];

  return (
    <div className="menu-mgmt-container">


      <div className="mm-section-wrapper">
        <div className="mm-header-row">
          <h2 className="mm-section-header">Categories</h2>
          <div className="mm-actions-group">
            <button className="mm-btn-outline" onClick={() => { setSelectedCategoryDetails(null); setSelectedCategoryIcon('Utensils'); setIsAddCategoryOpen(true); }}>
              <Plus size={16} /> Add Category
            </button>
            <button className="mm-btn-primary" onClick={() => { setIngredientRows([]); setIsAddItemOpen(true); }}>
              <Plus size={16} /> Add Menu Item
            </button>
          </div>
        </div>
        <div className="mm-categories-scroll">
          {categoriesWithCounts.map(cat => (
            <div
              key={cat.id}
              className={`mm-category-chip ${activeCategory === cat.id ? 'active' : ''}`}
              onClick={() => setActiveCategory(cat.id)}
              onMouseEnter={() => setHoveredCategory(cat.id)}
              onMouseLeave={() => setHoveredCategory(null)}
            >
              <div className="mm-cat-icon">
                <DynamicIcon name={cat.icon} size={18} />
              </div>
              <div>
                <div className="mm-cat-name">{cat.name}</div>
                <div className="mm-cat-count">{cat.itemCount} items</div>
              </div>

              {cat.id !== 'all' && hoveredCategory === cat.id && (
                <div className="mm-card-actions mm-cat-actions" style={{ opacity: 1, top: '6px', right: '6px' }} onClick={(e) => e.stopPropagation()}>
                  <button className="mm-icon-btn" onClick={(e) => { e.stopPropagation(); setSelectedCategoryDetails(cat); setSelectedCategoryIcon(cat.icon); setIsAddCategoryOpen(true); }}>
                    <Edit2 size={12} />
                  </button>
                  <button className="mm-icon-btn" onClick={(e) => handleDeleteCategory(cat.id, e)}>
                    <Trash2 size={12} />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="mm-section-wrapper">
        <div className="mm-header-controls">
          <div className="mm-search-wrapper">
            <Search size={18} className="mm-search-icon" />
            <input
              type="text"
              placeholder="Search menu items..."
              className="mm-search-bar"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <div className="mm-filters">
            <button className={`mm-filter-btn ${activeFilter === 'all' ? 'active' : ''}`} onClick={() => setActiveFilter('all')}>All</button>
            <button className={`mm-filter-btn ${activeFilter === 'veg' ? 'active' : ''}`} onClick={() => setActiveFilter('veg')}>Veg</button>
            <button className={`mm-filter-btn ${activeFilter === 'nonveg' ? 'active' : ''}`} onClick={() => setActiveFilter('nonveg')}>Non-Veg</button>
          </div>
        </div>

        <div className="mm-menu-grid">
          {filteredItems.map(item => (
            <div
              key={item.id}
              className={`mm-menu-card ${!item.inStock ? 'out-of-stock' : ''}`}
              // onClick={() => { setViewingItem(item); setIsDetailsOpen(true); setChartPeriod('This Week'); }}
              onClick={() => { setViewingItem(item); setIsDetailsOpen(true); setChartPeriod('This Week'); setActiveMediaIndex(0); }}
            >
              <div className="mm-menu-card-inner">
                {(!item.imageUrl || item.imageUrl.includes('via.placeholder.com')) ? (
                  <div className="mm-menu-img-placeholder">No Image</div>
                ) : (
                  <img src={item.imageUrl} alt={item.name} className="mm-menu-img" />
                )}
                <div className="mm-menu-info">
                  <div>
                    <h3 className="mm-menu-name">{item.name || 'Unnamed Item'}</h3>
                    <div className="mm-menu-meta">
                      <span className={item.isVeg ? 'mm-veg-indicator' : 'mm-nonveg-indicator'}></span>
                      <span className="mm-rating"><Star size={12} fill="currentColor" /> {item.rating || 0}</span>
                    </div>
                  </div>
                  <div className="mm-menu-footer">
                    <span className="mm-menu-price">{item.price}</span>
                    <div className="mm-stock-toggle-wrapper" onClick={(e) => e.stopPropagation()}>
                      <label className="mm-toggle-wrapper">
                        <input type="checkbox" className="mm-toggle-switch" checked={item.inStock} onChange={(e) => { e.stopPropagation(); handleToggleStock(item); }} />
                        <span className="mm-toggle-slider"></span>
                      </label>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mm-card-actions" onClick={(e) => e.stopPropagation()}>
                <button className="mm-icon-btn" onClick={(e) => { e.stopPropagation(); setSelectedItemDetails(item); setIngredientRows(item.ingredients ? item.ingredients.map((i: any) => ({ ...i, id: Math.random().toString() })) : []); }}>
                  <Edit2 size={14} />
                </button>
                <button className="mm-icon-btn" onClick={(e) => { e.stopPropagation(); handleDeleteItem(item.id); }}>
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
          {filteredItems.length === 0 && <div className="mm-empty-state">No items found in this category.</div>}
        </div>
      </div>

      {/* Add Category Modal */}
      {isAddCategoryOpen && (
        <div className="mm-modal-overlay">
          <form className="mm-modal-content" onSubmit={handleSaveCategory}>
            <div className="mm-modal-header">
              <h3 className="mm-modal-title">{selectedCategoryDetails ? 'Edit Category' : 'Add New Category'}</h3>
              <button type="button" className="mm-modal-close" onClick={() => { setIsAddCategoryOpen(false); setSelectedCategoryDetails(null); }}><X size={20} /></button>
            </div>

            <div className="mm-form-body">
              <div className="mm-form-row">
                <div className="mm-form-group">
                  <label className="mm-form-label">Category Name</label>
                  <input type="text" name="name" className="mm-form-input" placeholder="e.g. Main Course" defaultValue={selectedCategoryDetails?.name || ''} required />
                </div>
                <div className="mm-form-group">
                  <label className="mm-form-label">Priority</label>
                  <input type="number" name="priority" className="mm-form-input" placeholder="e.g. 1" defaultValue={selectedCategoryDetails?.priority || ''} required min="1" />
                </div>
              </div>

              <div className="mm-form-group">
                <label className="mm-form-label">Select Icon</label>
                <div className="mm-icon-grid">
                  {AVAILABLE_ICONS.map(iconName => (
                    <div
                      key={iconName}
                      className={`mm-icon-option ${selectedCategoryIcon === iconName ? 'active' : ''}`}
                      onClick={() => setSelectedCategoryIcon(iconName)}
                      title={iconName}
                    >
                      <DynamicIcon name={iconName} size={18} />
                    </div>
                  ))}
                </div>
                <input type="hidden" name="icon" value={selectedCategoryIcon} />
              </div>
            </div>

            <div className="mm-form-footer">
              <button type="button" className="mm-btn-text" onClick={() => { setIsAddCategoryOpen(false); setSelectedCategoryDetails(null); }}>Cancel</button>
              <button type="submit" className="mm-btn-primary">Save Category</button>
            </div>
          </form>
        </div>
      )}

      {/* Add/Edit Menu Item Modal */}
      {(isAddItemOpen || selectedItemDetails) && (
        <div className="mm-modal-overlay">
          <form className="mm-modal-content large-modal" onSubmit={handleSaveItem}>
            <div className="mm-modal-header">
              <h3 className="mm-modal-title">{selectedItemDetails ? 'Edit Menu Item' : 'Add Menu Item'}</h3>
              <button type="button" className="mm-modal-close" onClick={() => { setIsAddItemOpen(false); setSelectedItemDetails(null); setSelectedImageFile(null); setSelectedModelFile(null); setIngredientRows([]); }}><X size={20} /></button>
            </div>

            <div className="mm-form-body">
              <div className="mm-section-row">
                <div className="mm-section-info">
                  <h4 className="mm-section-title">Basic Information</h4>
                  <p className="mm-section-desc">Add the description of the product.</p>
                </div>
                <div className="mm-section-inputs">
                  <div className="mm-form-row">
                    <div className="mm-form-group">
                      <label className="mm-form-label">Item Name</label>
                      <input type="text" name="name" className="mm-form-input" placeholder="e.g. Margherita Pizza" defaultValue={selectedItemDetails?.name || ''} required />
                    </div>
                    <div className="mm-form-group">
                      <label className="mm-form-label">Category</label>
                      <select name="category" className="mm-form-select" defaultValue={selectedItemDetails?.category || ''} required>
                        <option value="" disabled>Select Category</option>
                        {categories.map(cat => (<option key={cat.id} value={cat.id}>{cat.name}</option>))}
                      </select>
                    </div>
                  </div>
                  <div className="mm-form-group">
                    <label className="mm-form-label">Dietary</label>
                    <div className="mm-radio-group">
                      <label className="mm-radio-label"><input type="radio" name="dietary" value="veg" className="mm-radio-input" defaultChecked={selectedItemDetails ? selectedItemDetails.isVeg : true} /> Veg</label>
                      <label className="mm-radio-label"><input type="radio" name="dietary" value="nonveg" className="mm-radio-input" defaultChecked={selectedItemDetails ? !selectedItemDetails.isVeg : false} /> Non-Veg</label>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mm-section-row">
                <div className="mm-section-info">
                  <h4 className="mm-section-title">Pricing & Details</h4>
                  <p className="mm-section-desc">Add base price and weight.</p>
                </div>
                <div className="mm-section-inputs">
                  <div className="mm-form-row">
                    <div className="mm-form-group">
                      <label className="mm-form-label">Base Price (₹)</label>
                      <input type="number" name="price" className="mm-form-input" placeholder="0.00" defaultValue={selectedItemDetails ? selectedItemDetails.price.replace(/[^0-9.-]+/g, "") : ''} required />
                    </div>
                    <div className="mm-form-group">
                      <label className="mm-form-label">Weight</label>
                      <input type="text" name="weight" className="mm-form-input" placeholder="e.g. 250g" defaultValue={selectedItemDetails?.weight || ''} />
                    </div>
                  </div>
                </div>
              </div>

              <div className="mm-section-row">
                <div className="mm-section-info">
                  <h4 className="mm-section-title">Descriptions</h4>
                  <p className="mm-section-desc">Make sure the product description contains a detailed explanation.</p>
                </div>
                <div className="mm-section-inputs">
                  <div className="mm-form-group">
                    <textarea name="description" className="mm-form-textarea" placeholder="Write a delicious description..." defaultValue={selectedItemDetails?.description || ''}></textarea>
                  </div>
                </div>
              </div>

              <div className="mm-section-row">
                <div className="mm-section-info">
                  <h4 className="mm-section-title">Ingredients List</h4>
                  <p className="mm-section-desc">Add ingredients and their specific weights.</p>
                </div>
                <div className="mm-section-inputs">
                  {ingredientRows.map((row) => (
                    <div key={row.id} className="mm-ingredient-row">
                      <input type="text" className="mm-form-input" placeholder="e.g. Chicken" value={row.name} onChange={(e) => updateIngredient(row.id, 'name', e.target.value)} style={{ flex: 2 }} />
                      <input type="text" className="mm-form-input" placeholder="e.g. 250g" value={row.weight} onChange={(e) => updateIngredient(row.id, 'weight', e.target.value)} style={{ flex: 1 }} />
                      <button type="button" className="mm-icon-btn-danger" onClick={() => removeIngredient(row.id)}><Trash2 size={16} /></button>
                    </div>
                  ))}
                  <button type="button" className="mm-btn-dashed" onClick={addIngredientRow}><Plus size={16} /> Add Ingredient</button>
                </div>
              </div>

              <div className="mm-section-row">
                <div className="mm-section-info">
                  <h4 className="mm-section-title">Media</h4>
                  <p className="mm-section-desc">Upload product image and optional video.</p>
                </div>
                <div className="mm-section-inputs">
                  <div className="mm-form-group" style={{ position: 'relative' }}>
                    <input type="file" accept="image/*" onChange={(e) => setSelectedImageFile(e.target.files?.[0] || null)} style={{ position: 'absolute', opacity: 0, width: '100%', height: '100%', cursor: 'pointer', zIndex: 10 }} />
                    <div className="mm-drag-drop-zone" style={{ backgroundImage: selectedItemDetails && !selectedImageFile ? `url(${selectedItemDetails.imageUrl})` : 'none', backgroundSize: 'cover', backgroundPosition: 'center' }}>
                      <div className="mm-drag-drop-inner" style={{ background: 'rgba(0,0,0,0.6)', padding: '10px', borderRadius: '8px', display: 'flex', flexDirection: 'column', alignItems: 'center', color: '#fff', width: '100%', justifyContent: 'center' }}>
                        <ImagePlus size={28} />
                        <span className="mm-drag-drop-text">{selectedImageFile ? selectedImageFile.name : (selectedItemDetails?.imageUrl ? 'Change Image' : 'Click or drag image to upload')}</span>
                        <span className="mm-drag-drop-subtext">SVG, PNG, JPG or GIF</span>
                      </div>
                    </div>
                  </div>
                  <div className="mm-form-group" style={{ position: 'relative', marginTop: '12px' }}>
                    <input type="file" accept="video/*" onChange={(e) => setSelectedModelFile(e.target.files?.[0] || null)} style={{ position: 'absolute', opacity: 0, width: '100%', height: '100%', cursor: 'pointer', zIndex: 10 }} />
                    <div className="mm-drag-drop-zone">
                      <Video size={28} className="mm-drag-drop-icon" style={{ color: selectedModelFile || selectedItemDetails?.modelUrl ? '#386ae8' : '' }} />
                      <span className="mm-drag-drop-text">{selectedModelFile ? selectedModelFile.name : (selectedItemDetails?.modelUrl ? 'Clip Uploaded. Click to replace.' : 'Click or drag video clip to upload')}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mm-section-row" style={{ borderBottom: 'none', paddingBottom: 0, marginBottom: 0, alignItems: 'center' }}>
                <div className="mm-section-info">
                  <h4 className="mm-section-title" style={{ marginBottom: 0 }}>Stock Status</h4>
                </div>
                <div className="mm-section-inputs">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <label className="mm-toggle-wrapper">
                      <input type="checkbox" name="inStock" value="true" defaultChecked={selectedItemDetails ? selectedItemDetails.inStock : true} className="mm-toggle-switch" />
                      <span className="mm-toggle-slider"></span>
                    </label>
                    <span style={{ fontSize: '14px', fontWeight: 600, color: '#e2e2ec' }}>In Stock</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="mm-form-footer">
              <button type="button" className="mm-btn-text" onClick={() => { setIsAddItemOpen(false); setSelectedItemDetails(null); setSelectedImageFile(null); setSelectedModelFile(null); setIngredientRows([]); }}>Cancel</button>
              <button type="submit" className="mm-btn-primary">Save Item</button>
            </div>
          </form>
        </div>
      )}

      {/* Details Modal — Bento Grid Layout */}
      {isDetailsOpen && viewingItem && (
        <div className="mm-modal-overlay" onClick={() => setIsDetailsOpen(false)}>
          <div className="mm-bento-modal" onClick={(e) => e.stopPropagation()}>

            {/* Close Button */}
            <button className="mm-bento-close" onClick={() => setIsDetailsOpen(false)}>
              <X size={22} />
            </button>

            {/* Scrollable Content */}
            <div className="mm-bento-scroll">
              <div className="mm-bento-grid">

                {/* ── LEFT COLUMN ── */}
                <div className="mm-bento-left">

                  {/* Hero Image */}
                  <div className="mm-bento-hero-wrap">
                    {(() => {
                      const mediaItems = [];
                      if (viewingItem.modelUrl) mediaItems.push({ type: 'video', url: viewingItem.modelUrl });
                      if (viewingItem.imageUrl && !viewingItem.imageUrl.includes('via.placeholder.com')) mediaItems.push({ type: 'image', url: viewingItem.imageUrl });
                      if (mediaItems.length === 0) mediaItems.push({ type: 'image', url: '' });

                      return (
                        <div className="mm-bento-hero-carousel">
                          {mediaItems.map((media, idx) => (
                            <div key={idx} className={`mm-bento-hero-slide${activeMediaIndex === idx ? ' active' : ''}`}>
                              {media.type === 'video' ? (
                                <video
                                  src={media.url}
                                  autoPlay={activeMediaIndex === idx}
                                  muted
                                  loop
                                  playsInline
                                />
                              ) : media.url ? (
                                <img src={media.url} alt={viewingItem.name} />
                              ) : (
                                <div style={{ width: '100%', height: '100%', background: '#11131a', borderRadius: '20px', display: 'grid', placeItems: 'center', color: '#8d90a0', fontSize: '13px' }}>No Media</div>
                              )}
                            </div>
                          ))}
                          {mediaItems.length > 1 && (
                            <div className="mm-bento-hero-nav">
                              {mediaItems.map((_, idx) => (
                                <button key={idx} className={`mm-bento-hero-dot${activeMediaIndex === idx ? ' active' : ''}`} onClick={() => setActiveMediaIndex(idx)} />
                              ))}
                              <button className="mm-bento-hero-next-btn" onClick={() => setActiveMediaIndex(prev => (prev + 1) % mediaItems.length)}>
                                <span className="material-symbols-outlined" style={{ fontSize: 18 }}>chevron_right</span>
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })()}
                    <span className={`mm-bento-diet-badge ${viewingItem.isVeg ? 'veg' : 'nonveg'}`}>
                      {viewingItem.isVeg ? 'Veg' : 'Non-Veg'}
                    </span>
                    <div className="mm-bento-hero-gradient" />
                  </div>

                  {/* Product Info Card */}
                  <div className="mm-bento-info-card">
                    <div className="mm-bento-info-top">
                      <div>
                        <h1 className="mm-bento-item-name">{viewingItem.name}</h1>
                        <div className="mm-bento-category-row">
                          <span className="material-symbols-outlined mm-bento-cat-icon">category</span>
                          <span className="mm-bento-cat-text">
                            {categories.find(c => c.id === viewingItem.category)?.name || viewingItem.category}
                          </span>
                        </div>
                      </div>
                      <span className="mm-bento-price">{viewingItem.price}</span>
                    </div>
                    <p className="mm-bento-desc">
                      {viewingItem.description || 'No description provided.'}
                    </p>
                  </div>

                  {/* Metric Chips + Edit Button */}
                  <div className="mm-bento-metrics-row">
                    <div className="mm-bento-metric-chip">
                      <span className="material-symbols-outlined mm-bento-metric-icon">scale</span>
                      <span className="mm-bento-metric-label">Weight</span>
                      <span className="mm-bento-metric-value">{viewingItem.weight || '—'}</span>
                    </div>
                    <button
                      className="mm-bento-edit-chip"
                      onClick={() => {
                        setIsDetailsOpen(false);
                        setSelectedItemDetails(viewingItem);
                        setIngredientRows(
                          viewingItem.ingredients
                            ? viewingItem.ingredients.map((i: any) => ({ ...i, id: Math.random().toString() }))
                            : []
                        );
                      }}
                    >
                      <Edit2 size={20} />
                      <span>Edit</span>
                    </button>
                  </div>
                </div>

                {/* ── RIGHT COLUMN ── */}
                <div className="mm-bento-right">

                  {/* Sales Analytics Card */}
                  <div className="mm-bento-card">
                    <div className="mm-bento-card-header">
                      <h3 className="mm-bento-card-title">Sales Analytics</h3>
                      <select
                        className="mm-bento-period-select"
                        value={chartPeriod}
                        onChange={(e) => setChartPeriod(e.target.value)}
                      >
                        <option>This Week</option>
                        <option>Last Week</option>
                        <option>This Month</option>
                      </select>
                    </div>

                    {/* Bar Chart */}
                    <div className="mm-bento-chart">
                      {itemWeeklyStats.map((stat, i) => {
                        const peakVal = Math.max(...itemWeeklyStats.map(d => d.count));
                        const isPeak = peakVal > 0 && stat.count === peakVal;
                        const pct = maxData > 0 ? (stat.count / maxData) * 100 : 0;
                        return (
                          <div key={i} className="mm-bento-bar-col">
                            <span className={`mm-bento-bar-count${isPeak ? ' peak' : ''}`}>{stat.count}</span>
                            <div className="mm-bento-bar-track">
                              <div
                                className={`mm-bento-bar-fill${isPeak ? ' peak' : ''}`}
                                style={{ height: `${Math.max(pct, 4)}%` }}
                              />
                            </div>
                            <span className={`mm-bento-bar-label${isPeak ? ' peak' : ''}`}>
                              {stat.day.slice(0, 1)}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    <div className="mm-bento-chart-footer">
                      <span>
                        Total Orders:{' '}
                        <strong className="mm-bento-total">
                          {itemWeeklyStats.reduce((s, d) => s + d.count, 0)}
                        </strong>
                      </span>
                      <span className="mm-bento-trend">
                        <span className="material-symbols-outlined" style={{ fontSize: 14 }}>trending_up</span>
                        +12%
                      </span>
                    </div>
                  </div>

                  {/* Ingredients BOM Card */}
                  <div className="mm-bento-card mm-bento-card-grow">
                    <div className="mm-bento-card-header">
                      <div className="mm-bento-bom-title-row">
                        <h3 className="mm-bento-card-title mm-bento-bom-heading">
                          Ingredients BOM
                        </h3>
                        <span className="mm-bento-bom-badge">BOM-001</span>
                      </div>
                      <button
                        className="mm-bento-add-btn"
                        onClick={() => {
                          setIsDetailsOpen(false);
                          setSelectedItemDetails(viewingItem);
                          setIngredientRows(
                            viewingItem.ingredients
                              ? viewingItem.ingredients.map((i: any) => ({ ...i, id: Math.random().toString() }))
                              : [{ id: Math.random().toString(), name: '', weight: '' }]
                          );
                        }}
                      >
                        <span className="material-symbols-outlined" style={{ fontSize: 20 }}>add</span>
                      </button>
                    </div>

                    <div className="mm-bento-ingredients">
                      {viewingItem.ingredients && viewingItem.ingredients.length > 0 ? (
                        viewingItem.ingredients.map((ing: any, idx: number) => (
                          <div key={idx} className="mm-bento-ingredient-row">
                            <div className="mm-bento-ing-left">
                              <span className="material-symbols-outlined mm-bento-ing-icon">grain</span>
                              <span className="mm-bento-ing-name">{ing.name}</span>
                              <div className="mm-bento-ing-dots" />
                            </div>
                            <span className="mm-bento-ing-weight">{ing.weight}</span>
                          </div>
                        ))
                      ) : (
                        <p className="mm-bento-no-ingredients">No ingredients listed.</p>
                      )}
                    </div>
                  </div>

                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
