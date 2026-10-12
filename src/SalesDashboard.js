import React, { useMemo, useState, useEffect, useCallback, lazy, Suspense } from 'react';
import { useNavigate } from 'react-router-dom';
import styled, { createGlobalStyle, keyframes, css } from 'styled-components';
import { motion, AnimatePresence } from 'framer-motion';

// Lazy load icons
const FiFileText = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiFileText })));
const FiList = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiList })));
const FiArrowRight = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiArrowRight })));
const FiTrendingUp = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiTrendingUp })));
const FiUsers = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiUsers })));
const FiSettings = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiSettings })));
const FiClipboard = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiClipboard })));
const FiPrinter = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiPrinter })));
const FiScissors = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiScissors })));
const FiStar = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiStar })));
const FiX = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiX })));
const FiShoppingCart = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiShoppingCart })));
const FiLayers = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiLayers })));
const FiBox = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiBox })));
const FiPackage = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiPackage })));
const FiTag = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiTag })));
const FiGrid = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiGrid })));
const FiClock = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiClock })));
const FiCalendar = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiCalendar })));
const FiMenu = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiMenu })));
const FiHome = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiHome })));
const FiBarChart2 = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiBarChart2 })));
const FiBell = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiBell })));
const FiSearch = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiSearch })));
const FiMoreVertical = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiMoreVertical })));
const FiActivity = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiActivity })));
const FiCheckCircle = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiCheckCircle })));
const FiAlertCircle = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiAlertCircle })));
const FiEdit = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiEdit })));
const FiZap = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiZap })));
const FiRefreshCw = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiRefreshCw })));

// Theme Tokens
const THEME = {
  bg: '#f8fafc',
  cardBg: '#ffffff',
  border: '#e2e8f0',
  borderLight: '#f1f5f9',
  borderBlue: '#bfdbfe',
  borderHover: '#3b82f6',
  text: {
    primary: '#0f172a',
    secondary: '#475569',
    muted: '#94a3b8',
    blue: '#1d4ed8',
  },
  accent: {
    indigo: '#2563eb', // Royal Blue
    indigoLight: '#eff6ff',
    purple: '#1d4ed8',
    purpleLight: '#dbeafe',
    cyan: '#0284c7',
    cyanLight: '#e0f2fe',
    emerald: '#059669',
    emeraldLight: '#ecfdf5',
    amber: '#d97706',
    amberLight: '#fef3c7',
    rose: '#dc2626',
    roseLight: '#fef2f2',
  },
  shadow: {
    sm: '0 1px 3px rgba(15, 23, 42, 0.04), 0 1px 2px rgba(15, 23, 42, 0.02)',
    md: '0 4px 14px -1px rgba(37, 99, 235, 0.07), 0 2px 6px -2px rgba(15, 23, 42, 0.04)',
    lg: '0 14px 30px -4px rgba(37, 99, 235, 0.12), 0 4px 10px -2px rgba(15, 23, 42, 0.03)',
    glow: '0 8px 30px rgba(37, 99, 235, 0.18)',
  }
};

// Production Pipeline Stages Configuration
const PIPELINE_STAGES = [
  { id: 'sales_planning', label: 'Sales & Planning', color: '#1e40af', gradient: 'linear-gradient(135deg, #1e3a8a, #2563eb)', icon: 'FiShoppingCart' },
  { id: 'material_cutting', label: 'Material & Cutting', color: '#2563eb', gradient: 'linear-gradient(135deg, #2563eb, #3b82f6)', icon: 'FiScissors' },
  { id: 'embellish_processing', label: 'Embellishments & Process', color: '#0284c7', gradient: 'linear-gradient(135deg, #0284c7, #38bdf8)', icon: 'FiBox' },
  { id: 'logistics_reference', label: 'Logistics & Reference', color: '#059669', gradient: 'linear-gradient(135deg, #059669, #10b981)', icon: 'FiPackage' }
];

const getCardStage = (cardId) => {
  if ([1, 2, 3, 16, 17, 18, 22].includes(cardId)) return 'sales_planning';
  if ([4, 6, 7, 8, 11, 12, 23].includes(cardId)) return 'material_cutting';
  if ([9, 10, 13, 14, 19, 21].includes(cardId)) return 'embellish_processing';
  return 'logistics_reference';
};

const getPriorityStyles = (priority) => {
  const styles = {
    critical: {
      color: '#dc2626',
      bgColor: '#fef2f2',
      borderColor: '#fecaca',
      label: 'CRITICAL',
    },
    high: {
      color: '#d97706',
      bgColor: '#fef3c7',
      borderColor: '#fde68a',
      label: 'HIGH',
    },
    medium: {
      color: '#2563eb',
      bgColor: '#eff6ff',
      borderColor: '#bfdbfe',
      label: 'MEDIUM',
    },
    low: {
      color: '#059669',
      bgColor: '#ecfdf5',
      borderColor: '#a7f3d0',
      label: 'LOW',
    },
  };
  return styles[priority] || { color: '#475569', bgColor: '#f8fafc', borderColor: '#e2e8f0', label: 'NORMAL' };
};

const shimmer = keyframes`
  0% { background-position: -200% 0; }
  100% { background-position: 200% 0; }
`;

const pulseGlow = keyframes`
  0%, 100% { opacity: 0.8; transform: scale(1); }
  50% { opacity: 1; transform: scale(1.05); }
`;

// Card Data
const CARDS = [
  { id: 1, icon: 'FiFileText', title: 'Sales Order Form', description: 'Create and manage customer sales orders', path: '/sales-order', category: 'Orders', priority: 'high', stats: '24 today', trend: '+12%' },
  { id: 2, icon: 'FiList', title: 'Order Tracking', description: 'Monitor production status in real-time', path: '/sales-data', category: 'Orders', priority: 'medium', stats: '12 pending', trend: '+5%' },
  { id: 3, icon: 'FiGrid', title: 'All Orders', description: 'Complete order management system', path: '/all-order-details', category: 'Orders', priority: 'low', stats: '156 total', trend: '-3%' },
  { id: 7, icon: 'FiClipboard', title: 'Cutting Job Order', description: 'Create cutting job orders with precision', path: '/job-order-form', category: 'Cutting', priority: 'high', stats: '5 today', trend: '+8%' },
  { id: 8, icon: 'FiList', title: 'All Cutting Jobs', description: 'Manage all cutting orders efficiently', path: '/all-job-orders', category: 'Cutting', priority: 'medium', stats: '42 active', trend: '+2%' },
  { id: 22, icon: 'FiEdit', title: 'Job Order Amendment', description: 'Modify cutting job orders with change tracking', path: '/job-order-amendment', category: 'Cutting', priority: 'high', stats: 'Live Edit', trend: 'Audit' },
  { id: 23, icon: 'FiEdit', title: 'Update JobOrder', description: 'Update existing cutting job order details', path: '/job-order-amendment', category: 'Cutting', priority: 'high', stats: 'Live Edit', trend: 'Update' },
  { id: 9, icon: 'FiScissors', title: 'Embroidery Challan', description: 'Embroidery order management', path: '/embroidery-challan', category: 'Embroidery', priority: 'medium', stats: '15 pending', trend: '-5%' },
  { id: 10, icon: 'FiPrinter', title: 'Printing Challan', description: 'Printing order tracking', path: '/printing-challan', category: 'Printing', priority: 'high', stats: '8 today', trend: '+18%' },
  { id: 11, icon: 'FiScissors', title: 'Cutting Details', description: 'Cutting budget calculator', path: '/cutting-budget', category: 'Cutting', priority: 'low', stats: '3 entries', trend: '0%' },
  { id: 12, icon: 'FiPackage', title: 'Cutting Records', description: 'Historical cutting data', path: '/details', category: 'Cutting', priority: 'low', stats: '28 records', trend: '+15%' },
  { id: 13, icon: 'FiBox', title: 'Embroidery Pending', description: 'Pending embroidery challans', path: '/emb-pending-challan', category: 'Embroidery', priority: 'critical', stats: '7 pending', trend: '+30%' },
  { id: 14, icon: 'FiPrinter', title: 'Printing Pending', description: 'Pending printing challans', path: '/printing-pending-challan', category: 'Printing', priority: 'high', stats: '4 pending', trend: '+22%' },
  { id: 15, icon: 'FiTag', title: 'SOP Documents', description: 'Standard operating procedures', path: '/sop', category: 'Documents', priority: 'low', stats: 'Updated', trend: 'New' },
  { id: 16, icon: 'FiX', title: 'Cancel Order', description: 'Order cancellation workflow', path: '/cancel-order', category: 'Orders', priority: 'medium', stats: '2 today', trend: '-8%' },
  { id: 20, icon: 'FiPackage', title: 'Packing Report', description: 'Update packing reports', path: '/packing-report', category: 'Logistics', priority: 'high', stats: '9 pending', trend: '+16%' },
  { id: 21, icon: 'FiLayers', title: 'Cut-Ready Lots', description: 'Lots ready for embroidery & printing', path: '/cut-ready-lots', category: 'Cutting', priority: 'medium', stats: 'Active', trend: '0%' },
];

// Category config
const CATEGORIES = [
  { id: 'all', label: 'All Modules', icon: 'FiGrid', color: '#2563eb' },
  { id: 'Orders', label: 'Orders', icon: 'FiShoppingCart', color: '#2563eb' },
  { id: 'Cutting', label: 'Cutting', icon: 'FiScissors', color: '#0284c7' },
  { id: 'Embroidery', label: 'Embroidery', icon: 'FiBox', color: '#7c3aed' },
  { id: 'Printing', label: 'Printing', icon: 'FiPrinter', color: '#d97706' },
  { id: 'Documents', label: 'Documents', icon: 'FiFileText', color: '#475569' },
  { id: 'Logistics', label: 'Logistics', icon: 'FiPackage', color: '#059669' },
];

const iconComponents = {
  FiFileText, FiList, FiArrowRight, FiTrendingUp, FiUsers, FiSettings, FiClipboard,
  FiPrinter, FiScissors, FiStar, FiX, FiShoppingCart, FiLayers, FiBox, FiPackage,
  FiTag, FiGrid, FiClock, FiCalendar, FiMenu, FiHome, FiBarChart2, FiBell, FiSearch, FiMoreVertical,
  FiActivity, FiCheckCircle, FiAlertCircle, FiEdit, FiZap, FiRefreshCw
};

const CANCEL_ROUTES = {
  sale: '/cancel-order/sales',
  job: '/cancel-order/job',
};

// Global Styles Override
const GlobalStyle = createGlobalStyle`
  @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&family=Outfit:wght@400;500;600;700;800&display=swap');

  * {
    margin: 0;
    padding: 0;
    box-sizing: border-box;
  }

  body {
    font-family: 'Plus Jakarta Sans', 'Outfit', -apple-system, BlinkMacSystemFont, sans-serif;
    background-color: ${THEME.bg} !important;
    color: ${THEME.text.primary} !important;
    overflow-x: hidden;
  }

  ::-webkit-scrollbar {
    width: 6px;
    height: 6px;
  }

  ::-webkit-scrollbar-track {
    background: #f1f5f9;
  }

  ::-webkit-scrollbar-thumb {
    background: #cbd5e1;
    border-radius: 10px;
  }

  ::-webkit-scrollbar-thumb:hover {
    background: #94a3b8;
  }
`;

const SalesDashboard = () => {
  const navigate = useNavigate();
  const [activeCategory, setActiveCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showCancelPicker, setShowCancelPicker] = useState(false);
  const [viewMode, setViewMode] = useState('board'); // 'board' or 'list'
  const [priorityFilter, setPriorityFilter] = useState('all'); // 'all', 'high', 'favorites'
  const [currentTime, setCurrentTime] = useState(() => new Date());

  const [favorites, setFavorites] = useState(() => {
    const saved = localStorage.getItem('favoriteModulesModern');
    return saved ? JSON.parse(saved) : [1, 7, 8, 22];
  });

  useEffect(() => {
    document.title = "Executive Workspace | MH Factory Suite";
    localStorage.setItem('favoriteModulesModern', JSON.stringify(favorites));
  }, [favorites]);

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  // Compute category counts dynamically
  const categoryCounts = useMemo(() => {
    const counts = { all: CARDS.length };
    CARDS.forEach(card => {
      counts[card.category] = (counts[card.category] || 0) + 1;
    });
    return counts;
  }, []);

  const filteredCards = useMemo(() => {
    let filtered = CARDS;
    if (activeCategory !== 'all') {
      filtered = filtered.filter(card => card.category === activeCategory);
    }
    if (priorityFilter === 'high') {
      filtered = filtered.filter(card => card.priority === 'critical' || card.priority === 'high');
    } else if (priorityFilter === 'favorites') {
      filtered = filtered.filter(card => favorites.includes(card.id));
    }
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(card =>
        card.title.toLowerCase().includes(query) ||
        card.description.toLowerCase().includes(query) ||
        card.category.toLowerCase().includes(query)
      );
    }
    return filtered;
  }, [activeCategory, priorityFilter, searchQuery, favorites]);

  const handleCardClick = useCallback((card) => {
    if (card.id === 16) {
      setShowCancelPicker(true);
      return;
    }
    navigate(card.path);
  }, [navigate]);

  const handlePick = useCallback((type) => {
    setShowCancelPicker(false);
    navigate(CANCEL_ROUTES[type]);
  }, [navigate]);

  const toggleFavorite = useCallback((cardId, e) => {
    e.stopPropagation();
    setFavorites(prev =>
      prev.includes(cardId) ? prev.filter(id => id !== cardId) : [...prev, cardId]
    );
  }, []);

  const renderIcon = (iconName, props = {}) => {
    const IconComponent = iconComponents[iconName];
    return IconComponent ? <IconComponent {...props} /> : null;
  };

  const favoriteCardsData = useMemo(() => {
    return CARDS.filter(c => favorites.includes(c.id));
  }, [favorites]);

  const resetAllFilters = () => {
    setActiveCategory('all');
    setPriorityFilter('all');
    setSearchQuery('');
  };

  const formattedDate = useMemo(() => {
    return currentTime.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric'
    });
  }, [currentTime]);

  const formattedTime = useMemo(() => {
    return currentTime.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit'
    });
  }, [currentTime]);

  const greetingGreeting = useMemo(() => {
    const hr = currentTime.getHours();
    if (hr < 12) return 'Good Morning';
    if (hr < 18) return 'Good Afternoon';
    return 'Good Evening';
  }, [currentTime]);

  return (
    <>
      <GlobalStyle />
      <DashboardContainer>
        {/* Top Executive Command Bar */}
        <HeroCommandBar>
          <HeroGlowOrb $top="-40px" $right="180px" $size="220px" $color="rgba(37, 99, 235, 0.28)" />
          <HeroGlowOrb $top="40px" $right="-30px" $size="260px" $color="rgba(29, 78, 216, 0.3)" />

          <HeroLeft>
            <GreetingBadge>
              <GreetingSparkle>✨</GreetingSparkle>
              <SystemPulseDot />
              <span>MH Production Cloud Active</span>
            </GreetingBadge>

            <HeroHeadline>
              {greetingGreeting}, <span>Production Team</span>
            </HeroHeadline>
            <HeroSubline>
              <span>{formattedDate} • {formattedTime}</span>
              <span className="divider">•</span>
              <span>Central Factory Dispatch & Job Order Control</span>
            </HeroSubline>
          </HeroLeft>

          <HeroRight>
            {/* View Mode Toggle */}
            <SegmentedToggle>
              <ToggleTab
                $active={viewMode === 'board'}
                onClick={() => setViewMode('board')}
              >
                {renderIcon('FiLayers', { size: 14 })}
                <span>Pipeline Board</span>
              </ToggleTab>
              <ToggleTab
                $active={viewMode === 'list'}
                onClick={() => setViewMode('list')}
              >
                {renderIcon('FiList', { size: 14 })}
                <span>Table View</span>
              </ToggleTab>
            </SegmentedToggle>

            {/* Instant Search Bar */}
            <HeroSearchBar>
              <SearchIconWrap>
                {renderIcon('FiSearch', { size: 16 })}
              </SearchIconWrap>
              <HeroSearchInput
                type="text"
                placeholder="Search modules, cutting, jobs..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <ClearSearchBtn onClick={() => setSearchQuery('')} title="Clear search">
                  {renderIcon('FiX', { size: 14 })}
                </ClearSearchBtn>
              )}
            </HeroSearchBar>
          </HeroRight>
        </HeroCommandBar>

        {/* Mobile Scrolling Categories */}
        <MobileCategoryList>
          {CATEGORIES.map((category) => (
            <MobileCategoryItem
              key={category.id}
              $active={activeCategory === category.id && priorityFilter === 'all'}
              onClick={() => {
                setActiveCategory(category.id);
                setPriorityFilter('all');
              }}
            >
              {renderIcon(category.icon, { size: 14 })}
              <span>{category.label}</span>
              <span className="count">{categoryCounts[category.id] || 0}</span>
            </MobileCategoryItem>
          ))}
        </MobileCategoryList>

        {/* Main Workspace Split Layout */}
        <WorkspaceLayout>
          {/* Left Navigation Sidebar */}
          <LeftPane>
            <NavCard>
              <NavHeaderGroup>
                <NavHeaderTitle>Categories</NavHeaderTitle>
                <NavTotalBadge>{CARDS.length} Total</NavTotalBadge>
              </NavHeaderGroup>

              <NavList>
                {CATEGORIES.map((category) => {
                  const isActive = activeCategory === category.id && priorityFilter === 'all';
                  return (
                    <NavItem
                      key={category.id}
                      $active={isActive}
                      onClick={() => {
                        setActiveCategory(category.id);
                        setPriorityFilter('all');
                      }}
                    >
                      <NavIconWrapper $active={isActive} $color={category.color}>
                        {renderIcon(category.icon, { size: 15 })}
                      </NavIconWrapper>
                      <NavLabel>{category.label}</NavLabel>
                      <NavCountBadge $active={isActive}>
                        {categoryCounts[category.id] || 0}
                      </NavCountBadge>
                    </NavItem>
                  );
                })}
              </NavList>
            </NavCard>

            <NavCard>
              <NavHeaderGroup>
                <NavHeaderTitle>Starred Shortcuts</NavHeaderTitle>
                <FavStarIcon>{renderIcon('FiStar', { size: 13, fill: '#f59e0b', stroke: '#f59e0b' })}</FavStarIcon>
              </NavHeaderGroup>

              <FavList>
                {favoriteCardsData.map((card) => (
                  <FavItem key={card.id} onClick={() => handleCardClick(card)}>
                    <FavIconCircle>
                      {renderIcon(card.icon, { size: 13, color: THEME.accent.indigo })}
                    </FavIconCircle>
                    <FavTitle>{card.title}</FavTitle>
                    <FavRemoveBtn
                      onClick={(e) => toggleFavorite(card.id, e)}
                      title="Remove from favorites"
                    >
                      {renderIcon('FiX', { size: 12 })}
                    </FavRemoveBtn>
                  </FavItem>
                ))}
                {favoriteCardsData.length === 0 && (
                  <FavEmptyState>
                    <span>Click the star icon on any module card to pin it here.</span>
                  </FavEmptyState>
                )}
              </FavList>
            </NavCard>
          </LeftPane>

          {/* Right Main Stage */}
          <RightPane>
            {/* KPI Executive Metric Deck */}
            <MetricGrid>
              <MetricCard
                $active={priorityFilter === 'all' && activeCategory === 'all'}
                onClick={resetAllFilters}
                title="Click to view all modules"
              >
                <MetricGlowLine $gradient="linear-gradient(90deg, #2563eb, #3b82f6)" />
                <MetricTop>
                  <MetricIconBox $bg="rgba(37, 99, 235, 0.1)" $color="#2563eb" $border="rgba(37, 99, 235, 0.2)">
                    {renderIcon('FiGrid', { size: 18 })}
                  </MetricIconBox>
                  <MetricPill $type="blue">Active Suite</MetricPill>
                </MetricTop>
                <MetricValue>{CARDS.length}</MetricValue>
                <MetricLabel>Total Factory Modules</MetricLabel>
              </MetricCard>

              <MetricCard
                $active={priorityFilter === 'favorites'}
                onClick={() => setPriorityFilter(prev => prev === 'favorites' ? 'all' : 'favorites')}
                title="Click to filter bookmarked modules"
              >
                <MetricGlowLine $gradient="linear-gradient(90deg, #d97706, #fbbf24)" />
                <MetricTop>
                  <MetricIconBox $bg="rgba(217, 119, 6, 0.1)" $color="#d97706" $border="rgba(217, 119, 6, 0.2)">
                    {renderIcon('FiStar', { size: 18, fill: '#d97706' })}
                  </MetricIconBox>
                  <MetricPill $type="amber">Quick Pin</MetricPill>
                </MetricTop>
                <MetricValue>{favorites.length}</MetricValue>
                <MetricLabel>Starred Shortcuts</MetricLabel>
              </MetricCard>

              <MetricCard
                $active={priorityFilter === 'high'}
                onClick={() => setPriorityFilter(prev => prev === 'high' ? 'all' : 'high')}
                title="Click to filter high priority modules"
              >
                <MetricGlowLine $gradient="linear-gradient(90deg, #dc2626, #f87171)" />
                <MetricTop>
                  <MetricIconBox $bg="rgba(220, 38, 38, 0.1)" $color="#dc2626" $border="rgba(220, 38, 38, 0.2)">
                    {renderIcon('FiZap', { size: 18 })}
                  </MetricIconBox>
                  <MetricPill $type="rose">Critical & High</MetricPill>
                </MetricTop>
                <MetricValue>
                  {CARDS.filter(c => c.priority === 'critical' || c.priority === 'high').length}
                </MetricValue>
                <MetricLabel>High Priority Queues</MetricLabel>
              </MetricCard>

              <MetricCard onClick={() => navigate('/all-job-orders')} title="Open cutting jobs">
                <MetricGlowLine $gradient="linear-gradient(90deg, #059669, #34d399)" />
                <MetricTop>
                  <MetricIconBox $bg="rgba(5, 150, 105, 0.1)" $color="#059669" $border="rgba(5, 150, 105, 0.2)">
                    {renderIcon('FiTrendingUp', { size: 18 })}
                  </MetricIconBox>
                  <MetricPill $type="emerald">Live Sync</MetricPill>
                </MetricTop>
                <MetricValue>99.4%</MetricValue>
                <MetricLabel>System Health Score</MetricLabel>
              </MetricCard>
            </MetricGrid>

            {/* Modules Area */}
            <ModulesSection>
              <SectionHeaderRow>
                <SectionTitleGroup>
                  <SectionTitle>
                    {priorityFilter === 'favorites' ? (
                      'Starred Shortcuts'
                    ) : priorityFilter === 'high' ? (
                      'High Priority Queues'
                    ) : activeCategory === 'all' ? (
                      'Production Workspaces'
                    ) : (
                      `${activeCategory} Department`
                    )}
                  </SectionTitle>
                  <CountPill>{filteredCards.length} modules</CountPill>
                  {(activeCategory !== 'all' || priorityFilter !== 'all' || searchQuery) && (
                    <ActiveFilterChip>
                      <span>Filtered</span>
                      <button onClick={resetAllFilters} title="Reset all filters">
                        {renderIcon('FiX', { size: 12 })}
                      </button>
                    </ActiveFilterChip>
                  )}
                </SectionTitleGroup>

                <HeaderActions>
                  {(activeCategory !== 'all' || priorityFilter !== 'all' || searchQuery) && (
                    <ResetButton onClick={resetAllFilters}>
                      {renderIcon('FiRefreshCw', { size: 12 })}
                      <span>Reset Filters</span>
                    </ResetButton>
                  )}
                </HeaderActions>
              </SectionHeaderRow>

              <Suspense fallback={<LoadingSkeleton />}>
                {viewMode === 'board' ? (
                  /* WORKFLOW PIPELINE KANBAN BOARD */
                  <BoardLayout>
                    {PIPELINE_STAGES.map((stage) => {
                      const stageCards = filteredCards.filter(c => getCardStage(c.id) === stage.id);
                      return (
                        <BoardColumn key={stage.id}>
                          <ColumnHeader $borderColor={stage.color}>
                            <ColumnHeaderLeft>
                              <ColumnIconWrap $gradient={stage.gradient}>
                                {renderIcon(stage.icon, { size: 14, color: '#ffffff' })}
                              </ColumnIconWrap>
                              <ColumnTitleText>{stage.label}</ColumnTitleText>
                            </ColumnHeaderLeft>
                            <ColumnBadge>{stageCards.length}</ColumnBadge>
                          </ColumnHeader>

                          <BoardColumnBody>
                            <AnimatePresence mode="popLayout">
                              {stageCards
                                .sort((a, b) => {
                                  const aFav = favorites.includes(a.id);
                                  const bFav = favorites.includes(b.id);
                                  if (aFav && !bFav) return -1;
                                  if (!aFav && bFav) return 1;
                                  return 0;
                                })
                                .map((card) => {
                                  const pStyle = getPriorityStyles(card.priority);
                                  const isFav = favorites.includes(card.id);

                                  return (
                                    <PipelineCard
                                      key={card.id}
                                      onClick={() => handleCardClick(card)}
                                      $priorityColor={pStyle.color}
                                      whileHover={{ y: -3 }}
                                      layout
                                      initial={{ opacity: 0, scale: 0.96 }}
                                      animate={{ opacity: 1, scale: 1 }}
                                      exit={{ opacity: 0, scale: 0.96 }}
                                      transition={{ duration: 0.16 }}
                                    >
                                      {/* Top Row: Icon + Priority Tag + Star */}
                                      <CardTopRow>
                                        <CardIconCircle $bg={pStyle.bgColor} $color={pStyle.color} $border={pStyle.borderColor}>
                                          {renderIcon(card.icon, { size: 16 })}
                                        </CardIconCircle>

                                        <CardPillsGroup>
                                          <PriorityTag $color={pStyle.color} $bg={pStyle.bgColor} $border={pStyle.borderColor}>
                                            <span className="dot" />
                                            {pStyle.label}
                                          </PriorityTag>

                                          <StarBtn
                                            onClick={(e) => toggleFavorite(card.id, e)}
                                            $active={isFav}
                                            title={isFav ? "Remove bookmark" : "Bookmark module"}
                                          >
                                            {renderIcon('FiStar', {
                                              size: 14,
                                              fill: isFav ? '#f59e0b' : 'none',
                                              stroke: isFav ? '#f59e0b' : '#94a3b8'
                                            })}
                                          </StarBtn>
                                        </CardPillsGroup>
                                      </CardTopRow>

                                      {/* Content */}
                                      <CardContent>
                                        <CardTitle>{card.title}</CardTitle>
                                        <CardDescription>{card.description}</CardDescription>
                                      </CardContent>

                                      {/* Footer: Live Stats + Launch Arrow */}
                                      <CardFooter>
                                        <StatsBadgeGroup>
                                          <CategoryTag>{card.category}</CategoryTag>
                                          {card.stats && (
                                            <MetricTag>
                                              <span className="pulse-dot" />
                                              {card.stats}
                                            </MetricTag>
                                          )}
                                        </StatsBadgeGroup>

                                        <CardLaunchButton className="launch-arrow">
                                          {renderIcon('FiArrowRight', { size: 14 })}
                                        </CardLaunchButton>
                                      </CardFooter>
                                    </PipelineCard>
                                  );
                                })}
                            </AnimatePresence>

                            {stageCards.length === 0 && (
                              <ColumnEmptyBox>
                                <span className="icon">📂</span>
                                <span className="text">No modules in this queue</span>
                              </ColumnEmptyBox>
                            )}
                          </BoardColumnBody>
                        </BoardColumn>
                      );
                    })}
                  </BoardLayout>
                ) : (
                  /* WORKSPACE DATA TABLE FORMAT */
                  <TableCard>
                    <TableWrapper>
                      <StyledTable>
                        <StyledThead>
                          <tr>
                            <Th style={{ width: '32%' }}>Module Name</Th>
                            <Th style={{ width: '28%' }}>Description</Th>
                            <Th style={{ width: '14%' }}>Category</Th>
                            <Th style={{ width: '12%' }}>Priority</Th>
                            <Th style={{ width: '14%', textAlign: 'right' }}>Actions</Th>
                          </tr>
                        </StyledThead>
                        <StyledTbody>
                          <AnimatePresence mode="popLayout">
                            {[...filteredCards]
                              .sort((a, b) => {
                                const aFav = favorites.includes(a.id);
                                const bFav = favorites.includes(b.id);
                                if (aFav && !bFav) return -1;
                                if (!aFav && bFav) return 1;
                                return 0;
                              })
                              .map((card) => {
                                const pStyle = getPriorityStyles(card.priority);
                                const isFav = favorites.includes(card.id);

                                return (
                                  <StyledTr key={card.id} onClick={() => handleCardClick(card)}>
                                    <StyledTd>
                                      <TableModuleCell>
                                        <TableIconBox $bg={pStyle.bgColor} $color={pStyle.color} $border={pStyle.borderColor}>
                                          {renderIcon(card.icon, { size: 17 })}
                                        </TableIconBox>
                                        <div>
                                          <TableModuleTitle>{card.title}</TableModuleTitle>
                                          <TableModuleStats>{card.stats} • {card.trend}</TableModuleStats>
                                        </div>
                                      </TableModuleCell>
                                    </StyledTd>

                                    <StyledTd>
                                      <TableDescText>{card.description}</TableDescText>
                                    </StyledTd>

                                    <StyledTd>
                                      <CategoryBadge>{card.category}</CategoryBadge>
                                    </StyledTd>

                                    <StyledTd>
                                      <PriorityBadge $color={pStyle.color} $bgColor={pStyle.bgColor} $borderColor={pStyle.borderColor}>
                                        <span className="dot" />
                                        {card.priority}
                                      </PriorityBadge>
                                    </StyledTd>

                                    <StyledTd style={{ textAlign: 'right' }}>
                                      <ActionBtnGroup onClick={e => e.stopPropagation()}>
                                        <StarTableBtn
                                          onClick={(e) => toggleFavorite(card.id, e)}
                                          $active={isFav}
                                        >
                                          {renderIcon('FiStar', {
                                            size: 14,
                                            fill: isFav ? '#f59e0b' : 'none',
                                            stroke: isFav ? '#f59e0b' : '#94a3b8'
                                          })}
                                        </StarTableBtn>

                                        <LaunchCircleBtn onClick={() => handleCardClick(card)} title="Open module">
                                          {renderIcon('FiArrowRight', { size: 14 })}
                                        </LaunchCircleBtn>
                                      </ActionBtnGroup>
                                    </StyledTd>
                                  </StyledTr>
                                );
                              })}
                          </AnimatePresence>
                        </StyledTbody>
                      </StyledTable>
                    </TableWrapper>
                  </TableCard>
                )}
              </Suspense>

              {filteredCards.length === 0 && (
                <EmptyFilterState>
                  <div className="icon">🔍</div>
                  <h4>No matching workspaces found</h4>
                  <p>Try refining your search keyword or clearing the selected category filters.</p>
                  <button onClick={resetAllFilters}>Reset Workspace Filters</button>
                </EmptyFilterState>
              )}
            </ModulesSection>
          </RightPane>
        </WorkspaceLayout>
      </DashboardContainer>

      {/* Cancel Order Picker Modal */}
      <AnimatePresence>
        {showCancelPicker && (
          <ModalBackdrop
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowCancelPicker(false)}
          >
            <ModalCard
              initial={{ scale: 0.94, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.94, opacity: 0, y: 15 }}
              onClick={(e) => e.stopPropagation()}
            >
              <ModalHeader>
                <div>
                  <ModalTitle>Cancel Order Module</ModalTitle>
                  <ModalSub>Select the target cancellation system to open</ModalSub>
                </div>
                <ModalCloseBtn onClick={() => setShowCancelPicker(false)}>
                  {renderIcon('FiX', { size: 16 })}
                </ModalCloseBtn>
              </ModalHeader>

              <ModalBody>
                <ModalOptionList>
                  <ModalOptionItem onClick={() => handlePick('sale')}>
                    <OptionIconBox $bg="#eff6ff" $color="#2563eb" $border="#bfdbfe">
                      {renderIcon('FiShoppingCart', { size: 22 })}
                    </OptionIconBox>
                    <OptionTextWrap>
                      <OptionHeading>Sales Order Cancellation</OptionHeading>
                      <OptionSubHeading>Manage customer-facing sales orders and terminations</OptionSubHeading>
                    </OptionTextWrap>
                    <OptionArrowWrap>
                      {renderIcon('FiArrowRight', { size: 16 })}
                    </OptionArrowWrap>
                  </ModalOptionItem>

                  <ModalOptionItem onClick={() => handlePick('job')}>
                    <OptionIconBox $bg="#ecfeff" $color="#0284c7" $border="#bae6fd">
                      {renderIcon('FiLayers', { size: 22 })}
                    </OptionIconBox>
                    <OptionTextWrap>
                      <OptionHeading>Job Order Cancellation</OptionHeading>
                      <OptionSubHeading>Halt and archive factory internal cutting & production lots</OptionSubHeading>
                    </OptionTextWrap>
                    <OptionArrowWrap>
                      {renderIcon('FiArrowRight', { size: 16 })}
                    </OptionArrowWrap>
                  </ModalOptionItem>
                </ModalOptionList>
              </ModalBody>
            </ModalCard>
          </ModalBackdrop>
        )}
      </AnimatePresence>
    </>
  );
};

// Loading Skeleton
const LoadingSkeleton = () => (
  <BoardLayout>
    {[...Array(4)].map((_, i) => (
      <SkeletonCol key={i} />
    ))}
  </BoardLayout>
);

const SkeletonCol = styled.div`
  background: #ffffff;
  border-radius: 16px;
  height: 400px;
  border: 1px solid #e2e8f0;
  animation: ${shimmer} 1.6s infinite linear;
  background: linear-gradient(90deg, #ffffff 0%, #f1f5f9 50%, #ffffff 100%);
  background-size: 200% 100%;
`;

// ================= STYLED COMPONENTS =================

const DashboardContainer = styled.div`
  display: flex;
  flex-direction: column;
  min-height: calc(100vh - 70px);
  background: 
    radial-gradient(1000px 350px at 0% 0%, rgba(37, 99, 235, 0.05), transparent 70%),
    radial-gradient(1200px 400px at 100% 0%, rgba(30, 64, 175, 0.04), transparent 70%),
    ${THEME.bg};
  padding: 1.25rem 1.5rem 2.5rem;
  max-width: 1980px;
  margin: 0 auto;
  position: relative;

  @media (max-width: 768px) {
    padding: 0.85rem 0.85rem 2rem;
  }
`;

const HeroCommandBar = styled.div`
  position: relative;
  overflow: hidden;
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 1.25rem;
  padding: 1.35rem 1.75rem;
  border-radius: 20px;
  background: linear-gradient(135deg, #091326 0%, #0f2452 45%, #1e40af 85%, #2563eb 100%);
  border: 1px solid rgba(255, 255, 255, 0.15);
  box-shadow: 0 16px 36px -6px rgba(15, 23, 42, 0.25), 0 0 0 1px rgba(255, 255, 255, 0.1) inset;
`;

const HeroGlowOrb = styled.div`
  position: absolute;
  top: ${props => props.$top};
  right: ${props => props.$right};
  width: ${props => props.$size};
  height: ${props => props.$size};
  border-radius: 50%;
  background: ${props => props.$color};
  filter: blur(55px);
  pointer-events: none;
`;

const HeroLeft = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  position: relative;
  z-index: 2;
`;

const GreetingBadge = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  font-size: 0.72rem;
  font-weight: 700;
  color: #93c5fd;
  text-transform: uppercase;
  letter-spacing: 0.07em;
`;

const GreetingSparkle = styled.span`
  font-size: 0.9rem;
`;

const SystemPulseDot = styled.span`
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #34d399;
  box-shadow: 0 0 10px #34d399;
  animation: ${pulseGlow} 2s infinite ease-in-out;
`;

const HeroHeadline = styled.h1`
  font-size: 1.45rem;
  font-weight: 800;
  color: #ffffff;
  letter-spacing: -0.02em;
  line-height: 1.2;

  span {
    color: #93c5fd;
    font-weight: 800;
  }

  @media (max-width: 640px) {
    font-size: 1.25rem;
  }
`;

const HeroSubline = styled.div`
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.8rem;
  color: rgba(226, 232, 240, 0.85);
  font-weight: 500;

  .divider {
    opacity: 0.4;
  }

  @media (max-width: 640px) {
    flex-direction: column;
    align-items: flex-start;
    gap: 0.2rem;
    .divider { display: none; }
  }
`;

const HeroRight = styled.div`
  display: flex;
  align-items: center;
  gap: 0.85rem;
  flex-wrap: wrap;
  position: relative;
  z-index: 2;

  @media (max-width: 768px) {
    width: 100%;
  }
`;

const SegmentedToggle = styled.div`
  display: flex;
  background: rgba(15, 23, 42, 0.45);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  padding: 0.25rem;
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.15);

  @media (max-width: 580px) {
    width: 100%;
  }
`;

const ToggleTab = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  padding: 0.55rem 0.95rem;
  border: none;
  background: ${props => props.$active ? '#ffffff' : 'transparent'};
  color: ${props => props.$active ? '#0f172a' : '#cbd5e1'};
  border-radius: 9px;
  font-weight: 700;
  font-size: 0.78rem;
  cursor: pointer;
  box-shadow: ${props => props.$active ? '0 4px 14px rgba(0, 0, 0, 0.18)' : 'none'};
  transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);

  &:hover {
    color: ${props => props.$active ? '#0f172a' : '#ffffff'};
  }

  @media (max-width: 580px) {
    flex: 1;
  }
`;

const HeroSearchBar = styled.div`
  display: flex;
  align-items: center;
  background: #ffffff;
  padding: 0.55rem 0.95rem;
  border-radius: 12px;
  border: 1px solid #cbd5e1;
  width: 290px;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.12);
  transition: all 0.2s ease;

  &:focus-within {
    border-color: #3b82f6;
    box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.25), 0 6px 18px rgba(0, 0, 0, 0.15);
  }

  @media (max-width: 768px) {
    width: 100%;
  }
`;

const SearchIconWrap = styled.div`
  display: flex;
  align-items: center;
  color: #2563eb;
  margin-right: 0.5rem;
`;

const HeroSearchInput = styled.input`
  border: none;
  outline: none;
  background: transparent;
  font-size: 0.82rem;
  font-weight: 600;
  color: #0f172a;
  width: 100%;

  &::placeholder {
    color: #94a3b8;
  }
`;

const ClearSearchBtn = styled.button`
  background: none;
  border: none;
  cursor: pointer;
  color: #94a3b8;
  display: flex;
  align-items: center;
  padding: 0.2rem;
  border-radius: 4px;

  &:hover {
    color: #0f172a;
    background: #f1f5f9;
  }
`;

const MobileCategoryList = styled.div`
  display: none;
  gap: 0.5rem;
  overflow-x: auto;
  padding: 0.75rem 0 0.25rem;
  margin-top: 0.5rem;
  -webkit-overflow-scrolling: touch;

  &::-webkit-scrollbar {
    display: none;
  }

  @media (max-width: 1024px) {
    display: flex;
  }
`;

const MobileCategoryItem = styled.button`
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.45rem 0.85rem;
  border-radius: 10px;
  border: 1px solid ${props => props.$active ? '#2563eb' : '#e2e8f0'};
  background: ${props => props.$active ? '#2563eb' : '#ffffff'};
  color: ${props => props.$active ? '#ffffff' : '#334155'};
  font-weight: 700;
  font-size: 0.78rem;
  cursor: pointer;
  box-shadow: ${THEME.shadow.sm};

  .count {
    background: ${props => props.$active ? 'rgba(255, 255, 255, 0.25)' : '#f1f5f9'};
    color: ${props => props.$active ? '#ffffff' : '#64748b'};
    padding: 0.1rem 0.4rem;
    border-radius: 6px;
    font-size: 0.68rem;
    font-weight: 800;
  }
`;

const WorkspaceLayout = styled.div`
  display: flex;
  gap: 1.35rem;
  margin-top: 1.35rem;

  @media (max-width: 1024px) {
    flex-direction: column;
    gap: 1rem;
  }
`;

const LeftPane = styled.div`
  width: 250px;
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
  flex-shrink: 0;

  @media (max-width: 1024px) {
    display: none;
  }
`;

const RightPane = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
  min-width: 0;
`;

const NavCard = styled.div`
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  padding: 1rem 0.9rem;
  box-shadow: 0 4px 16px -2px rgba(15, 23, 42, 0.05);
`;

const NavHeaderGroup = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 0.35rem 0.65rem;
  border-bottom: 1px solid #f1f5f9;
  margin-bottom: 0.5rem;
`;

const NavHeaderTitle = styled.h4`
  font-size: 0.75rem;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: #1e40af;
  font-weight: 800;
`;

const NavTotalBadge = styled.span`
  font-size: 0.68rem;
  font-weight: 800;
  color: #2563eb;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  padding: 0.1rem 0.45rem;
  border-radius: 8px;
`;

const FavStarIcon = styled.div`
  display: flex;
  align-items: center;
`;

const NavList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
`;

const NavItem = styled.button`
  display: flex;
  align-items: center;
  gap: 0.65rem;
  padding: 0.55rem 0.75rem;
  width: 100%;
  border-radius: 10px;
  cursor: pointer;
  border: 1px solid ${props => props.$active ? '#bfdbfe' : 'transparent'};
  background: ${props => props.$active ? 'linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)' : 'transparent'};
  color: ${props => props.$active ? '#1e40af' : '#334155'};
  font-weight: ${props => props.$active ? '800' : '600'};
  font-size: 0.8rem;
  text-align: left;
  transition: all 0.18s ease;

  &:hover {
    background: ${props => props.$active ? 'linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)' : '#f8fafc'};
    color: ${props => props.$active ? '#1e40af' : '#0f172a'};
    transform: translateX(2px);
  }
`;

const NavIconWrapper = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  color: ${props => props.$active ? '#1d4ed8' : (props.$color || '#2563eb')};
`;

const NavLabel = styled.span`
  flex: 1;
`;

const NavCountBadge = styled.span`
  font-size: 0.68rem;
  font-weight: 800;
  padding: 0.15rem 0.45rem;
  border-radius: 6px;
  background: ${props => props.$active ? '#2563eb' : '#f1f5f9'};
  color: ${props => props.$active ? '#ffffff' : '#64748b'};
`;

const FavList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
`;

const FavItem = styled.div`
  display: flex;
  align-items: center;
  gap: 0.55rem;
  padding: 0.45rem 0.65rem;
  border-radius: 9px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  cursor: pointer;
  transition: all 0.18s ease;

  &:hover {
    background: #eff6ff;
    border-color: #bfdbfe;
    transform: translateX(2px);

    .fav-remove {
      opacity: 1;
    }
  }
`;

const FavIconCircle = styled.div`
  width: 24px;
  height: 24px;
  border-radius: 6px;
  background: #ffffff;
  border: 1px solid #bfdbfe;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
`;

const FavTitle = styled.span`
  flex: 1;
  font-size: 0.78rem;
  font-weight: 700;
  color: #0f172a;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

const FavRemoveBtn = styled.button`
  background: none;
  border: none;
  cursor: pointer;
  color: #94a3b8;
  display: flex;
  align-items: center;
  padding: 0.15rem;
  border-radius: 4px;
  transition: color 0.15s;

  &:hover {
    color: #dc2626;
  }
`;

const FavEmptyState = styled.div`
  padding: 0.75rem 0.5rem;
  text-align: center;
  font-size: 0.72rem;
  color: #94a3b8;
  line-height: 1.4;
`;

/* METRIC / KPI STATS DECK */
const MetricGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 1.15rem;

  @media (max-width: 1200px) {
    grid-template-columns: repeat(2, 1fr);
  }
  @media (max-width: 580px) {
    grid-template-columns: 1fr;
  }
`;

const MetricCard = styled.div`
  background: #ffffff;
  padding: 1.1rem 1.25rem;
  border-radius: 16px;
  border: 1px solid ${props => props.$active ? '#2563eb' : '#e2e8f0'};
  box-shadow: ${props => props.$active ? '0 10px 25px -4px rgba(37, 99, 235, 0.15)' : '0 4px 14px -2px rgba(15, 23, 42, 0.05)'};
  cursor: pointer;
  position: relative;
  overflow: hidden;
  transition: all 0.22s cubic-bezier(0.4, 0, 0.2, 1);

  &:hover {
    transform: translateY(-3px);
    border-color: #3b82f6;
    box-shadow: 0 12px 28px -4px rgba(37, 99, 235, 0.14);
  }
`;

const MetricGlowLine = styled.div`
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 3px;
  background: ${props => props.$gradient};
`;

const MetricTop = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.75rem;
`;

const MetricIconBox = styled.div`
  width: 38px;
  height: 38px;
  border-radius: 10px;
  background: ${props => props.$bg};
  color: ${props => props.$color};
  border: 1px solid ${props => props.$border};
  display: flex;
  align-items: center;
  justify-content: center;
`;

const MetricPill = styled.span`
  font-size: 0.68rem;
  font-weight: 800;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  padding: 0.2rem 0.55rem;
  border-radius: 20px;

  ${props => props.$type === 'blue' && css`
    background: #eff6ff;
    color: #1d4ed8;
    border: 1px solid #bfdbfe;
  `}
  ${props => props.$type === 'amber' && css`
    background: #fef3c7;
    color: #b45309;
    border: 1px solid #fde68a;
  `}
  ${props => props.$type === 'rose' && css`
    background: #fef2f2;
    color: #b91c1c;
    border: 1px solid #fecaca;
  `}
  ${props => props.$type === 'emerald' && css`
    background: #ecfdf5;
    color: #047857;
    border: 1px solid #a7f3d0;
  `}
`;

const MetricValue = styled.div`
  font-size: 1.65rem;
  font-weight: 800;
  color: #0f172a;
  line-height: 1.1;
  letter-spacing: -0.02em;
`;

const MetricLabel = styled.div`
  font-size: 0.75rem;
  font-weight: 700;
  color: #64748b;
  margin-top: 0.35rem;
`;

/* MODULES SECTION */
const ModulesSection = styled.div`
  display: flex;
  flex-direction: column;
  gap: 1rem;
`;

const SectionHeaderRow = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.75rem;
`;

const SectionTitleGroup = styled.div`
  display: flex;
  align-items: center;
  gap: 0.65rem;
  flex-wrap: wrap;
`;

const SectionTitle = styled.h3`
  font-size: 1.1rem;
  font-weight: 800;
  color: #0f172a;
  letter-spacing: -0.01em;
`;

const CountPill = styled.span`
  background: #f1f5f9;
  border: 1px solid #e2e8f0;
  color: #475569;
  padding: 0.15rem 0.55rem;
  border-radius: 12px;
  font-size: 0.72rem;
  font-weight: 800;
`;

const ActiveFilterChip = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  color: #1e40af;
  padding: 0.15rem 0.55rem;
  border-radius: 12px;
  font-size: 0.72rem;
  font-weight: 800;

  button {
    background: none;
    border: none;
    cursor: pointer;
    color: #1e40af;
    display: flex;
    align-items: center;
    padding: 0;

    &:hover {
      color: #dc2626;
    }
  }
`;

const HeaderActions = styled.div`
  display: flex;
  align-items: center;
  gap: 0.6rem;
`;

const ResetButton = styled.button`
  background: #ffffff;
  border: 1px solid #cbd5e1;
  color: #2563eb;
  padding: 0.4rem 0.75rem;
  border-radius: 10px;
  font-size: 0.75rem;
  font-weight: 700;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 0.4rem;
  transition: all 0.2s ease;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);

  &:hover {
    background: #eff6ff;
    border-color: #3b82f6;
  }
`;

/* KANBAN BOARD LAYOUT */
const BoardLayout = styled.div`
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 1rem;
  align-items: start;

  @media (max-width: 1440px) {
    grid-template-columns: repeat(2, 1fr);
  }
  @media (max-width: 768px) {
    grid-template-columns: 1fr;
  }
`;

const BoardColumn = styled.div`
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 18px;
  padding: 0.85rem;
  box-shadow: 0 4px 16px -2px rgba(15, 23, 42, 0.04);
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  min-height: 440px;
  min-width: 0;
  position: relative;
  transition: all 0.2s ease;

  &:hover {
    border-color: #cbd5e1;
    box-shadow: 0 8px 24px -4px rgba(37, 99, 235, 0.08);
  }
`;

const ColumnHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 0.65rem;
  border-bottom: 2px solid ${props => props.$borderColor || '#2563eb'};
`;

const ColumnHeaderLeft = styled.div`
  display: flex;
  align-items: center;
  gap: 0.5rem;
`;

const ColumnIconWrap = styled.div`
  width: 28px;
  height: 28px;
  border-radius: 8px;
  background: ${props => props.$gradient};
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 2px 6px rgba(37, 99, 235, 0.2);
`;

const ColumnTitleText = styled.h4`
  font-size: 0.82rem;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: #0f172a;
`;

const ColumnBadge = styled.span`
  font-size: 0.72rem;
  font-weight: 800;
  color: #1e40af;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  padding: 0.15rem 0.55rem;
  border-radius: 8px;
`;

const BoardColumnBody = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  flex: 1;
`;

const PipelineCard = styled(motion.div)`
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-left: 4px solid ${props => props.$priorityColor || '#2563eb'};
  border-radius: 14px;
  padding: 0.85rem 0.95rem;
  cursor: pointer;
  position: relative;
  box-shadow: 0 2px 6px rgba(15, 23, 42, 0.03);
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);

  &:hover {
    border-color: #93c5fd;
    border-left-color: ${props => props.$priorityColor || '#1d4ed8'};
    background: linear-gradient(180deg, #ffffff 0%, #f8fafc 100%);
    box-shadow: 0 10px 24px -4px rgba(37, 99, 235, 0.12), 0 2px 6px -2px rgba(15, 23, 42, 0.04);

    .launch-arrow {
      transform: translateX(4px);
      background: #2563eb;
      color: #ffffff;
      border-color: #2563eb;
    }
  }
`;

const CardTopRow = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
`;

const CardIconCircle = styled.div`
  width: 34px;
  height: 34px;
  border-radius: 9px;
  background: ${props => props.$bg};
  color: ${props => props.$color};
  border: 1px solid ${props => props.$border};
  display: flex;
  align-items: center;
  justify-content: center;
`;

const CardPillsGroup = styled.div`
  display: flex;
  align-items: center;
  gap: 0.4rem;
`;

const PriorityTag = styled.span`
  font-size: 0.64rem;
  font-weight: 800;
  letter-spacing: 0.05em;
  padding: 0.15rem 0.45rem;
  border-radius: 6px;
  background: ${props => props.$bg};
  color: ${props => props.$color};
  border: 1px solid ${props => props.$border};
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;

  .dot {
    width: 4px;
    height: 4px;
    border-radius: 50%;
    background: ${props => props.$color};
  }
`;

const StarBtn = styled.button`
  background: none;
  border: none;
  cursor: pointer;
  padding: 0.25rem;
  border-radius: 6px;
  display: flex;
  align-items: center;
  color: #94a3b8;
  transition: all 0.15s;

  &:hover {
    background: #f1f5f9;
  }
`;

const CardContent = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
`;

const CardTitle = styled.h5`
  font-size: 0.88rem;
  font-weight: 800;
  color: #0f172a;
  letter-spacing: -0.01em;
`;

const CardDescription = styled.p`
  font-size: 0.74rem;
  color: #64748b;
  line-height: 1.35;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
`;

const CardFooter = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 0.45rem;
  border-top: 1px solid #f1f5f9;
`;

const StatsBadgeGroup = styled.div`
  display: flex;
  align-items: center;
  gap: 0.35rem;
  flex-wrap: wrap;
`;

const CategoryTag = styled.span`
  font-size: 0.66rem;
  font-weight: 700;
  background: #f1f5f9;
  color: #475569;
  padding: 0.1rem 0.45rem;
  border-radius: 6px;
  text-transform: uppercase;
  letter-spacing: 0.04em;
`;

const MetricTag = styled.span`
  font-size: 0.66rem;
  font-weight: 700;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  color: #1e40af;
  padding: 0.1rem 0.45rem;
  border-radius: 6px;
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;

  .pulse-dot {
    width: 4px;
    height: 4px;
    border-radius: 50%;
    background: #2563eb;
  }
`;

const CardLaunchButton = styled.div`
  width: 26px;
  height: 26px;
  border-radius: 7px;
  background: #f8fafc;
  border: 1px solid #cbd5e1;
  color: #2563eb;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s ease;
`;

const ColumnEmptyBox = styled.div`
  text-align: center;
  padding: 2rem 1rem;
  color: #94a3b8;
  font-size: 0.75rem;
  font-weight: 600;
  border: 1px dashed #cbd5e1;
  border-radius: 12px;
  background: #f8fafc;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.35rem;

  .icon {
    font-size: 1.4rem;
  }
`;

/* TABLE LIST FORMAT */
const TableCard = styled.div`
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 18px;
  box-shadow: 0 4px 16px -2px rgba(15, 23, 42, 0.05);
  overflow: hidden;
`;

const TableWrapper = styled.div`
  overflow-x: auto;
`;

const StyledTable = styled.table`
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  min-width: 720px;
`;

const StyledThead = styled.thead`
  background: linear-gradient(135deg, #091326 0%, #172554 60%, #1e40af 100%);
`;

const Th = styled.th`
  padding: 0.75rem 1rem;
  font-size: 0.72rem;
  font-weight: 800;
  text-transform: uppercase;
  color: #ffffff;
  letter-spacing: 0.06em;
`;

const StyledTbody = styled.tbody``;

const StyledTr = styled.tr`
  border-bottom: 1px solid #f1f5f9;
  cursor: pointer;
  transition: all 0.15s ease;

  &:hover {
    background: #f8fafc;
  }

  &:last-child {
    border-bottom: none;
  }
`;

const StyledTd = styled.td`
  padding: 0.75rem 1rem;
  vertical-align: middle;
`;

const TableModuleCell = styled.div`
  display: flex;
  align-items: center;
  gap: 0.85rem;
`;

const TableIconBox = styled.div`
  width: 36px;
  height: 36px;
  border-radius: 10px;
  background: ${props => props.$bg};
  color: ${props => props.$color};
  border: 1px solid ${props => props.$border};
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
`;

const TableModuleTitle = styled.div`
  font-weight: 800;
  font-size: 0.85rem;
  color: #0f172a;
`;

const TableModuleStats = styled.div`
  font-size: 0.7rem;
  color: #64748b;
  margin-top: 0.1rem;
`;

const TableDescText = styled.div`
  font-size: 0.78rem;
  color: #475569;
  line-height: 1.4;
`;

const CategoryBadge = styled.span`
  font-size: 0.66rem;
  font-weight: 800;
  padding: 0.2rem 0.6rem;
  border-radius: 20px;
  background: #f1f5f9;
  border: 1px solid #e2e8f0;
  color: #334155;
  text-transform: uppercase;
  letter-spacing: 0.04em;
`;

const PriorityBadge = styled.span`
  font-size: 0.66rem;
  font-weight: 800;
  padding: 0.2rem 0.65rem;
  border-radius: 20px;
  background: ${props => props.$bgColor};
  border: 1px solid ${props => props.$borderColor};
  color: ${props => props.$color};
  text-transform: uppercase;
  letter-spacing: 0.04em;
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;

  .dot {
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: ${props => props.$color};
  }
`;

const ActionBtnGroup = styled.div`
  display: flex;
  gap: 0.45rem;
  justify-content: flex-end;
  align-items: center;
`;

const StarTableBtn = styled.button`
  background: none;
  border: none;
  cursor: pointer;
  padding: 0.35rem;
  border-radius: 6px;
  display: inline-flex;
  align-items: center;
  transition: background 0.15s;

  &:hover {
    background: #f1f5f9;
  }
`;

const LaunchCircleBtn = styled.div`
  width: 28px;
  height: 28px;
  border-radius: 8px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  color: #1d4ed8;
  cursor: pointer;
  transition: all 0.18s;

  &:hover {
    background: #2563eb;
    color: #ffffff;
    border-color: #2563eb;
    transform: translateX(2px);
  }
`;

const EmptyFilterState = styled.div`
  text-align: center;
  padding: 3.5rem 1.5rem;
  background: #ffffff;
  border-radius: 20px;
  border: 1px solid #e2e8f0;
  max-width: 440px;
  margin: 1.5rem auto;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.04);

  .icon {
    font-size: 2.2rem;
    margin-bottom: 0.75rem;
  }

  h4 {
    font-size: 1.05rem;
    font-weight: 800;
    color: #0f172a;
    margin-bottom: 0.35rem;
  }

  p {
    font-size: 0.8rem;
    color: #64748b;
    margin-bottom: 1.25rem;
    line-height: 1.45;
  }

  button {
    background: #2563eb;
    color: #ffffff;
    border: none;
    padding: 0.55rem 1.15rem;
    border-radius: 10px;
    font-weight: 700;
    font-size: 0.8rem;
    cursor: pointer;
    box-shadow: 0 4px 12px rgba(37, 99, 235, 0.25);
    transition: all 0.18s ease;

    &:hover {
      background: #1d4ed8;
      transform: translateY(-1px);
    }
  }
`;

/* CANCEL MODAL */
const ModalBackdrop = styled(motion.div)`
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.55);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 1.25rem;
`;

const ModalCard = styled(motion.div)`
  background: #ffffff;
  border-radius: 24px;
  max-width: 480px;
  width: 100%;
  overflow: hidden;
  box-shadow: 0 25px 50px -12px rgba(15, 23, 42, 0.25);
  border: 1px solid #e2e8f0;
`;

const ModalHeader = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding: 1.4rem 1.6rem;
  border-bottom: 1px solid #f1f5f9;
`;

const ModalTitle = styled.h3`
  font-size: 1.2rem;
  font-weight: 800;
  color: #0f172a;
`;

const ModalSub = styled.p`
  font-size: 0.78rem;
  color: #64748b;
  margin-top: 0.15rem;
`;

const ModalCloseBtn = styled.button`
  background: #f1f5f9;
  border: none;
  cursor: pointer;
  color: #64748b;
  width: 32px;
  height: 32px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.15s;

  &:hover {
    background: #e2e8f0;
    color: #0f172a;
  }
`;

const ModalBody = styled.div`
  padding: 1.5rem 1.6rem 1.75rem;
`;

const ModalOptionList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
`;

const ModalOptionItem = styled.div`
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 1.1rem;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  border-radius: 16px;
  cursor: pointer;
  transition: all 0.2s ease;
  box-shadow: 0 2px 6px rgba(15, 23, 42, 0.03);

  &:hover {
    border-color: #3b82f6;
    background: #f8fafc;
    transform: translateY(-2px);
    box-shadow: 0 8px 20px -3px rgba(37, 99, 235, 0.12);

    .opt-arrow {
      transform: translateX(3px);
      color: #2563eb;
    }
  }
`;

const OptionIconBox = styled.div`
  width: 44px;
  height: 44px;
  background: ${props => props.$bg};
  border: 1px solid ${props => props.$border};
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: ${props => props.$color};
  flex-shrink: 0;
`;

const OptionTextWrap = styled.div`
  flex: 1;
`;

const OptionHeading = styled.div`
  font-weight: 800;
  font-size: 0.95rem;
  color: #0f172a;
  margin-bottom: 0.15rem;
`;

const OptionSubHeading = styled.div`
  font-size: 0.74rem;
  color: #64748b;
  line-height: 1.4;
`;

const OptionArrowWrap = styled.div`
  color: #94a3b8;
  display: flex;
  align-items: center;
  transition: all 0.18s;
`;

export default React.memo(SalesDashboard);