/**
 * PermissionGate — POS-017
 *
 * Wraps any action that requires manager-PIN override.
 * If the current user already has the permission, renders children directly.
 * If not, clicking the child triggers PinOverrideModal.
 *
 * Usage:
 *   <PermissionGate
 *     permission="order:void"
 *     actionLabel="Void Order"
 *     onAuthorized={(token) => handleVoid(orderId, token)}
 *   >
 *     <button>Void</button>
 *   </PermissionGate>
 */
import React, { useState, cloneElement, isValidElement } from 'react';
import { useAuthStore } from '../stores/authStore.ts';
import PinOverrideModal from './PinOverrideModal.tsx';

interface PermissionGateProps {
  permission: string;
  actionLabel?: string;
  onAuthorized: (overrideToken?: string) => void;
  children: React.ReactElement;
  /** If true, always require manager PIN even if user has the permission */
  alwaysRequireOverride?: boolean;
}

export default function PermissionGate({
  permission,
  actionLabel,
  onAuthorized,
  children,
  alwaysRequireOverride = false,
}: PermissionGateProps) {
  const { can } = useAuthStore();
  const [showModal, setShowModal] = useState(false);

  const hasPermission = can(permission) && !alwaysRequireOverride;

  function handleClick(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (hasPermission) {
      onAuthorized(undefined);
    } else {
      setShowModal(true);
    }
  }

  if (!isValidElement(children)) return children;

  const gatedChild = cloneElement(children as React.ReactElement<any>, {
    onClick: handleClick,
  });

  return (
    <>
      {gatedChild}
      {showModal && (
        <PinOverrideModal
          permission={permission}
          actionLabel={actionLabel}
          onSuccess={(token) => {
            setShowModal(false);
            onAuthorized(token);
          }}
          onClose={() => setShowModal(false)}
        />
      )}
    </>
  );
}
