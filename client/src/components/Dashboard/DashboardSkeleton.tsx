import React from 'react';

export const DashboardSkeleton: React.FC = () => {
  return (
    <div style={{ background: 'var(--ios-bg)', minHeight: '100vh', width: '100%', maxWidth: '100vw', overflowX: 'hidden' }}>
      {/* Skeleton Navbar */}
      <div className="py-2.5 px-3 px-md-4 border-bottom border-white border-opacity-10 d-flex justify-content-between align-items-center mb-3">
        <div className="d-flex align-items-center gap-2.5">
          <div className="skeleton-box rounded-circle" style={{ width: '38px', height: '38px' }} />
          <div>
            <div className="skeleton-box mb-1" style={{ width: '110px', height: '16px' }} />
            <div className="skeleton-box" style={{ width: '80px', height: '11px' }} />
          </div>
        </div>
        <div className="d-flex align-items-center gap-2">
          <div className="skeleton-box rounded-4" style={{ width: '34px', height: '34px' }} />
          <div className="skeleton-box rounded-4" style={{ width: '34px', height: '34px' }} />
        </div>
      </div>

      <div className="container-fluid px-3 px-md-4 app-content-body">
        {/* Skeleton Emotional Vibe Banner */}
        <div className="glass-card p-3 mb-3" style={{ height: '72px' }}>
          <div className="d-flex align-items-center justify-content-between h-100">
            <div className="d-flex align-items-center gap-2.5">
              <div className="skeleton-box rounded-circle" style={{ width: '34px', height: '34px' }} />
              <div>
                <div className="skeleton-box mb-1.5" style={{ width: '140px', height: '16px' }} />
                <div className="skeleton-box" style={{ width: '220px', height: '12px' }} />
              </div>
            </div>
            <div className="skeleton-box rounded-pill" style={{ width: '70px', height: '26px' }} />
          </div>
        </div>

        {/* Skeleton 4 Metric Cards */}
        <div className="row g-2 mb-3">
          {[1, 2, 3, 4].map(idx => (
            <div key={idx} className="col-6 col-lg-3">
              <div className="glass-card p-3" style={{ minHeight: '105px' }}>
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <div className="skeleton-box" style={{ width: '65px', height: '11px' }} />
                  <div className="skeleton-box rounded-circle" style={{ width: '20px', height: '20px' }} />
                </div>
                <div className="skeleton-box mb-2" style={{ width: '90px', height: '24px' }} />
                <div className="skeleton-box" style={{ width: '100%', height: '5px' }} />
              </div>
            </div>
          ))}
        </div>

        {/* Skeleton Spending Chart & Doughnut */}
        <div className="row g-2 mb-3">
          <div className="col-12 col-lg-8">
            <div className="glass-card p-3" style={{ height: '220px' }}>
              <div className="skeleton-box mb-3" style={{ width: '150px', height: '14px' }} />
              <div className="skeleton-box" style={{ width: '100%', height: '150px' }} />
            </div>
          </div>
          <div className="col-12 col-lg-4">
            <div className="glass-card p-3" style={{ height: '220px' }}>
              <div className="skeleton-box mb-3" style={{ width: '120px', height: '14px' }} />
              <div className="skeleton-box rounded-circle mx-auto" style={{ width: '130px', height: '130px' }} />
            </div>
          </div>
        </div>

        {/* Skeleton Recent Expenses List */}
        <div className="glass-card p-3">
          <div className="skeleton-box mb-3" style={{ width: '130px', height: '14px' }} />
          {[1, 2, 3].map(row => (
            <div key={row} className="d-flex align-items-center justify-content-between py-2 border-bottom border-white border-opacity-5">
              <div className="d-flex align-items-center gap-2">
                <div className="skeleton-box rounded-3" style={{ width: '32px', height: '32px' }} />
                <div>
                  <div className="skeleton-box mb-1" style={{ width: '90px', height: '13px' }} />
                  <div className="skeleton-box" style={{ width: '60px', height: '10px' }} />
                </div>
              </div>
              <div className="skeleton-box" style={{ width: '60px', height: '16px' }} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
