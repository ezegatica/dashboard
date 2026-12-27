'use client';
import React, { useState } from 'react';
import Image from 'next/image';
import ModalWrapper from '@components/ModalWrapper';
import { useRouter } from 'next/navigation';
import { uploadImagesAction } from '../actions';

export default function AddImage() {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const router = useRouter();

  const onClick = () => {
    setError(null);
    setOpen(true);
  };

  const onConfirm = async () => {
    if (files.length === 0) return;
    setLoading(true);
    setError(null);
    try {
      const formData = new FormData();
      for (const file of files) {
        formData.append('files', file);
      }
      const res = await uploadImagesAction(formData);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setOpen(false);
      setFiles([]);
      router.refresh();
    } finally {
      setLoading(false);
    }
  };
  const onChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setError(null);
      setFiles(Array.from(e.target.files));
    }
  };

  const onCancel = () => {
    setFiles([]);
    setError(null);
    setOpen(false);
  };

  const clearImage = (index: number) => {
    setFiles(prev => prev.filter((_, i) => i !== index));
  };
  
  return (
    <>
      {/* Button */}
      <button
        type="button"
        onClick={onClick}
        className="block rounded-md bg-indigo-600 py-2 px-3 text-center text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
      >
        Agregar imagen
      </button>
      {/* Modal */}
      <ModalWrapper
        open={open}
        setOpen={setOpen}
        onCancel={onCancel}
        onConfirm={onConfirm}
        loading={loading}
      >
        <div>
          {error && (
            <div className="mb-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}
          {!files || files.length < 1 ? (
            <div className="flex items-center justify-center w-full">
              <label
                htmlFor="dropzone-file"
                className="flex flex-col items-center justify-center w-full h-64 border-2 border-gray-300 border-dashed rounded-lg cursor-pointer bg-gray-50 dark:hover:bg-bray-800 dark:bg-gray-700 hover:bg-gray-100 dark:border-gray-600 dark:hover:border-gray-500 dark:hover:bg-gray-600"
              >
                <div className="flex flex-col items-center justify-center pt-5 pb-6">
                  <svg
                    aria-hidden="true"
                    className="w-10 h-10 mb-3 text-gray-400"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                    ></path>
                  </svg>
                  <p className="mb-2 text-sm text-gray-500 dark:text-gray-400">
                    <span className="font-semibold">Click to upload</span> or
                    drag and drop
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    PNG, JPG or JPEG
                  </p>
                </div>
                <input
                  id="dropzone-file"
                  type="file"
                  className="hidden"
                  accept="image/png, image/jpeg, image/jpg, image/webp"
                  multiple
                  onChange={e => onChange(e)}
                />
              </label>
            </div>
          ) : (
            <div className="flex items-center justify-center w-full">
              {files.map((file, i) => <>
              <Image
                onClick={() => clearImage(i)}
                src={URL.createObjectURL(file)}
                alt="Imagen"
                width={200}
                height={200}
              /> 
              </>)}
            </div>
          )}
        </div>
      </ModalWrapper>
    </>
  );
}
