/**
 * GDSCrossSectionView.jsx
 * =======================
 * Illustrative Vertical Semiconductor Fabrication Cross-Section Explorer
 * for FEOL -> MOL -> BEOL -> Passivation layers.
 *
 * Explicitly warns students that GDSII stores 2D mask polygons ONLY; 3D thicknesses,
 * doping profiles, and vertical film recipes belong to separate process/technology files.
 */

import React from 'react';
import { EDU_LAYER_STACK } from '../../../engine/gds/gdsTechnology.js';

export default function GDSCrossSectionView({ presentLayers = [], selectedLayerKey = null, onSelectLayer }) {
  const stackOrder = Object.values(EDU_LAYER_STACK).sort((a, b) => b.zOrder - a.zOrder);

  return (
    <div className="gds-xsec-panel" data-testid="gds-cross-section">
      <div className="gds-xsec-disclaimer">
        <strong>Illustrative Cross-Section Model:</strong> GDSII contains only 2D mask shapes. Real 3D film
        thicknesses, implants, and etch sequences depend on the foundry process recipe &amp; technology file.
      </div>

      <div className="gds-xsec-stack">
        {stackOrder.map((layer) => {
          const isPresent = presentLayers.includes(layer.key);
          const isSelected = selectedLayerKey === layer.key;
          return (
            <button
              key={layer.key}
              type="button"
              onClick={() => onSelectLayer && onSelectLayer(layer.key)}
              className={`gds-xsec-row ${isPresent ? 'gds-xsec-row--present' : 'gds-xsec-row--absent'} ${isSelected ? 'gds-xsec-row--selected' : ''}`}
              style={{ borderLeft: `5px solid ${layer.color}` }}
            >
              <div className="gds-xsec-row__top">
                <span className="gds-xsec-row__name">
                  {layer.name} <code>L{layer.gdsLayer}/D{layer.datatype}</code>
                </span>
                <span className={`gds-xsec-badge gds-xsec-badge--${layer.category.toLowerCase()}`}>
                  {layer.subStage}
                </span>
              </div>
              <div className="gds-xsec-row__meta">
                <span>Est. Film Thickness: ~{layer.crossSectionThicknessNm} nm (synthetic)</span>
                <span>{isPresent ? 'Present in active layout' : 'Not used in active layout'}</span>
              </div>
              <div className="gds-xsec-row__role">{layer.role}</div>
            </button>
          );
        })}

        <div className="gds-xsec-substrate">
          Crystalline P-Type Silicon Wafer Substrate (Base FEOL Host)
        </div>
      </div>
    </div>
  );
}
