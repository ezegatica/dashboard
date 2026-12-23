'use client';
import { usePathname, useRouter } from 'next/navigation';
import React, { Fragment } from 'react';
import { Disclosure, Menu, Transition } from '@headlessui/react';
import {
  Bars3Icon,
  ChevronDownIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import Image from 'next/image';
import Link from 'next/link';
import Spinner from './Spinner';
import { getAuthUIURL, getAuthURL } from '@/lib/urls';

function classNames(...classes: Array<string | boolean | undefined>) {
  return classes.filter(Boolean).join(' ');
}

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [loading, setLoading] = React.useState<boolean>(false);

  const accountUrl = `${getAuthUIURL().replace(/\/$/, '')}/account?app=${encodeURIComponent(
    process.env.NEXT_PUBLIC_SSO_APP_NAME || 'dashboard'
  )}`;

  const logout = async () => {
    setLoading(true);
    try {
      await Promise.allSettled([
        fetch('/api/auth/logout', { method: 'POST' }),
        fetch(`${getAuthURL().replace(/\/$/, '')}/api/auth/logout`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: '{}',
        }),
      ]);
      router.push('/login?logged_out=1');
      router.refresh();
    } catch (error) {
      console.log({ error });
    } finally {
      setLoading(false);
    }
  };

  const gatiAuthItems = [
    {
      name: 'Apps',
      href: '/dashboard/apps',
      current: pathname?.startsWith('/dashboard/apps'),
    },
    {
      name: 'Usuarios',
      href: '/dashboard/users',
      current: pathname?.startsWith('/dashboard/users'),
    },
    {
      name: 'Grupos',
      href: '/dashboard/groups',
      current: pathname?.startsWith('/dashboard/groups'),
    },
    {
      name: 'API Keys',
      href: '/dashboard/api-keys',
      current: pathname?.startsWith('/dashboard/api-keys'),
    },
  ];

  const isGatiAuthActive = gatiAuthItems.some((item) => item.current);

  const linksAfter = [
    {
      name: 'QMP',
      href: '/dashboard/qmp',
      current: pathname?.startsWith('/dashboard/qmp'),
    },
    {
      name: 'Emails',
      href: '/dashboard/emails',
      current: pathname?.startsWith('/dashboard/emails'),
    },
    {
      name: 'Ventas',
      href: '/dashboard/ventas',
      current: pathname === '/dashboard/ventas',
    },
    {
      name: 'URLs',
      href: '/dashboard/urls',
      current: pathname?.startsWith('/dashboard/urls'),
    },
    {
      name: 'Images',
      href: '/dashboard/images',
      current: pathname?.startsWith('/dashboard/images'),
    },
  ];

  return (
    <>
      <Disclosure as="nav" className="bg-gray-800">
        {({ open }) => (
          <>
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
              <div className="flex h-16 items-center justify-between">
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <Image
                      className="h-8 w-8"
                      src="https://ezegatica.com/assets/images/logo-64.png"
                      width={64}
                      height={64}
                      alt="Eze Gatica"
                    />
                  </div>
                  <div className="hidden md:block">
                    <div className="ml-10 flex items-center space-x-2">
                      <Link
                        href="/dashboard"
                        className={classNames(
                          pathname === '/dashboard'
                            ? 'bg-gray-900 text-white'
                            : 'text-gray-300 hover:bg-gray-700 hover:text-white',
                          'rounded-md px-3 py-2 text-sm font-medium'
                        )}
                        aria-current={pathname === '/dashboard' ? 'page' : undefined}
                        prefetch
                      >
                        Dashboard
                      </Link>

                      <Menu as="div" className="relative">
                        <Menu.Button
                          className={classNames(
                            isGatiAuthActive
                              ? 'bg-gray-900 text-white'
                              : 'text-gray-300 hover:bg-gray-700 hover:text-white',
                            'inline-flex items-center gap-1 rounded-md px-3 py-2 text-sm font-medium focus:outline-none'
                          )}
                        >
                          Gati Auth
                          <ChevronDownIcon className="h-4 w-4" aria-hidden="true" />
                        </Menu.Button>
                        <Transition
                          as={Fragment}
                          enter="transition ease-out duration-100"
                          enterFrom="transform opacity-0 scale-95"
                          enterTo="transform opacity-100 scale-100"
                          leave="transition ease-in duration-75"
                          leaveFrom="transform opacity-100 scale-100"
                          leaveTo="transform opacity-0 scale-95"
                        >
                          <Menu.Items className="absolute left-0 z-50 mt-2 w-48 origin-top-left rounded-md bg-white py-1 shadow-lg ring-1 ring-black/5 focus:outline-none">
                            {gatiAuthItems.map((item) => (
                              <Menu.Item key={item.name}>
                                {({ active }) => (
                                  <Link
                                    href={item.href}
                                    className={classNames(
                                      item.current
                                        ? 'bg-gray-100 font-semibold text-gray-900'
                                        : active
                                          ? 'bg-gray-50 text-gray-900'
                                          : 'text-gray-700',
                                      'block px-4 py-2 text-sm'
                                    )}
                                  >
                                    {item.name}
                                  </Link>
                                )}
                              </Menu.Item>
                            ))}
                          </Menu.Items>
                        </Transition>
                      </Menu>

                      {linksAfter.map((item) => (
                        <Link
                          key={item.name}
                          href={item.href}
                          className={classNames(
                            item.current
                              ? 'bg-gray-900 text-white'
                              : 'text-gray-300 hover:bg-gray-700 hover:text-white',
                            'rounded-md px-3 py-2 text-sm font-medium'
                          )}
                          aria-current={item.current ? 'page' : undefined}
                          prefetch
                        >
                          {item.name}
                        </Link>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="hidden md:flex items-center space-x-3">
                  <a
                    href={accountUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-gray-300 hover:bg-gray-700 hover:text-white px-3 py-2 rounded-md text-sm font-medium"
                  >
                    Mi Cuenta
                  </a>
                  <button
                    type="button"
                    onClick={logout}
                    disabled={loading}
                    className="text-gray-300 hover:bg-gray-700 hover:text-white px-3 py-2 rounded-md text-sm font-medium"
                  >
                    {loading ? <Spinner size="small" /> : 'Logout'}
                  </button>
                </div>

                <div className="-mr-2 flex md:hidden">
                  <Disclosure.Button className="inline-flex items-center justify-center rounded-md bg-gray-800 p-2 text-gray-400 hover:bg-gray-700 hover:text-white focus:outline-none focus:ring-2 focus:ring-white focus:ring-offset-2 focus:ring-offset-gray-800">
                    <span className="sr-only">Open main menu</span>
                    {open ? (
                      <XMarkIcon className="block h-6 w-6" aria-hidden="true" />
                    ) : (
                      <Bars3Icon className="block h-6 w-6" aria-hidden="true" />
                    )}
                  </Disclosure.Button>
                </div>
              </div>
            </div>

            <Disclosure.Panel className="md:hidden">
              <div className="space-y-1 px-2 pt-2 pb-3 sm:px-3">
                <Disclosure.Button
                  as={Link}
                  href="/dashboard"
                  className={classNames(
                    pathname === '/dashboard'
                      ? 'bg-gray-900 text-white'
                      : 'text-gray-300 hover:bg-gray-700 hover:text-white',
                    'block rounded-md px-3 py-2 text-base font-medium'
                  )}
                >
                  Dashboard
                </Disclosure.Button>

                <div className="pt-2 pb-1">
                  <p className="px-3 text-xs font-semibold uppercase tracking-wider text-gray-400">
                    Gati Auth
                  </p>
                  <div className="mt-1 space-y-1 pl-2">
                    {gatiAuthItems.map((item) => (
                      <Disclosure.Button
                        key={item.name}
                        as={Link}
                        href={item.href}
                        className={classNames(
                          item.current
                            ? 'bg-gray-900 text-white'
                            : 'text-gray-300 hover:bg-gray-700 hover:text-white',
                          'block rounded-md px-3 py-2 text-base font-medium'
                        )}
                      >
                        {item.name}
                      </Disclosure.Button>
                    ))}
                  </div>
                </div>

                {linksAfter.map((item) => (
                  <Disclosure.Button
                    key={item.name}
                    as={Link}
                    href={item.href}
                    className={classNames(
                      item.current
                        ? 'bg-gray-900 text-white'
                        : 'text-gray-300 hover:bg-gray-700 hover:text-white',
                      'block rounded-md px-3 py-2 text-base font-medium'
                    )}
                    aria-current={item.current ? 'page' : undefined}
                  >
                    {item.name}
                  </Disclosure.Button>
                ))}
                <a
                  href={accountUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="block rounded-md px-3 py-2 text-base font-medium text-gray-300 hover:bg-gray-700 hover:text-white"
                >
                  Mi Cuenta
                </a>
                <button
                  type="button"
                  onClick={logout}
                  disabled={loading}
                  className="block w-full text-left rounded-md px-3 py-2 text-base font-medium text-red-300 hover:bg-gray-700 hover:text-white"
                >
                  {loading ? 'Saliendo...' : 'Logout'}
                </button>
              </div>
            </Disclosure.Panel>
          </>
        )}
      </Disclosure>

      <header className="bg-white shadow">
        <div className="mx-auto max-w-7xl py-6 px-4 sm:px-6 lg:px-8">
          <h1 className="text-3xl font-bold tracking-tight text-gray-900">
            Panel de Control
          </h1>
        </div>
      </header>
    </>
  );
}
