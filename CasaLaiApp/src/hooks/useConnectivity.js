import { useEffect, useState } from 'react';
import { getConnectivity, subscribeConnectivity } from '../utils/connectivity';

/**
 * Hook de conectividad basado en el tráfico real de la API.
 * @returns {{ isOnline: boolean }}
 */
export const useConnectivity = () => {
  const [online, setOnline] = useState(getConnectivity());

  useEffect(() => subscribeConnectivity(setOnline), []);

  return { isOnline: online };
};

export default useConnectivity;
